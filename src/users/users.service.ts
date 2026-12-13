import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, In, Repository } from 'typeorm';
import { Role, ROLE_LEVEL } from '../common/permissions';
import { Lead } from '../entities/lead.entity';
import { LeadTask } from '../entities/lead-task.entity';
import { User } from '../entities/user.entity';
import { HierarchyService } from './hierarchy.service';
import { CreateUserDto, toUserDto, UpdateUserDto } from './user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly hierarchy: HierarchyService,
    private readonly dataSource: DataSource,
  ) {}

  async list(actor: User) {
    const ids = await this.hierarchy.visibleOwnerIds(actor);
    const where = ids ? { tenantId: actor.tenantId, id: In(ids) } : { tenantId: actor.tenantId };
    const rows = await this.users.find({ where, order: { name: 'ASC' } });
    return rows.map(toUserDto);
  }

  async create(actor: User, dto: CreateUserDto) {
    if (actor.role === Role.ADMIN && dto.role === Role.ADMIN) {
      throw new ForbiddenException('Only a super admin can create admins');
    }
    const parent = await this.findManageableParent(actor, dto.parentId ?? actor.id);
    if (ROLE_LEVEL[parent.role as Role] !== ROLE_LEVEL[dto.role] - 1) {
      throw new BadRequestException(`A ${dto.role} must report to a user one level above`);
    }
    await this.assertEmailFree(actor.tenantId, dto.email);

    const user = this.users.create({
      tenantId: actor.tenantId,
      parentId: parent.id,
      name: dto.name,
      email: dto.email.toLowerCase(),
      role: dto.role,
      phone: dto.phone ?? null,
      status: 'active',
      passwordHash: await bcrypt.hash(dto.password, 10),
    });
    return toUserDto(await this.users.save(user));
  }

  async update(actor: User, id: string, dto: UpdateUserDto) {
    const target = await this.findManageable(actor, id);

    if (dto.email && dto.email.toLowerCase() !== target.email) {
      await this.assertEmailFree(actor.tenantId, dto.email);
      target.email = dto.email.toLowerCase();
    }
    if (dto.parentId && dto.parentId !== target.parentId) {
      const parent = await this.findManageableParent(actor, dto.parentId);
      const subtree = await this.hierarchy.subtreeIds(target.id);
      if (subtree.includes(parent.id)) throw new BadRequestException('Cannot report to a subordinate');
      if (ROLE_LEVEL[parent.role as Role] !== ROLE_LEVEL[target.role as Role] - 1) {
        throw new BadRequestException(`A ${target.role} must report to a user one level above`);
      }
      target.parentId = parent.id;
    }
    if (dto.name !== undefined) target.name = dto.name;
    if (dto.phone !== undefined) target.phone = dto.phone;
    if (dto.status !== undefined) target.status = dto.status;
    if (dto.password) target.passwordHash = await bcrypt.hash(dto.password, 10);

    return toUserDto(await this.users.save(target));
  }

  /** Removing a user hands their leads, tasks and subordinates to their parent. */
  async remove(actor: User, id: string) {
    if (id === actor.id) throw new BadRequestException('You cannot remove yourself');
    const target = await this.findManageable(actor, id);
    if (target.role === Role.SUPER_ADMIN || !target.parentId) {
      throw new ForbiddenException('This user cannot be removed');
    }
    const newOwnerId = target.parentId;

    await this.dataSource.transaction(async (manager) => {
      await manager.update(Lead, { ownerId: target.id }, { ownerId: newOwnerId });
      await manager.update(LeadTask, { ownerId: target.id }, { ownerId: newOwnerId });
      await manager.update(User, { parentId: target.id }, { parentId: newOwnerId });
      await manager.delete(User, { id: target.id });
    });
    return { removed: true };
  }

  /** Users the actor can manage: the whole tenant for super admins, their subtree otherwise. */
  private async findManageable(actor: User, id: string): Promise<User> {
    const ids = await this.hierarchy.visibleOwnerIds(actor);
    const user = await this.users.findOne({ where: { id, tenantId: actor.tenantId } });
    if (!user) throw new NotFoundException('User not found');
    if (ids && !ids.includes(user.id)) throw new ForbiddenException('User is outside your team');
    return user;
  }

  private async findManageableParent(actor: User, parentId: string): Promise<User> {
    const parent = await this.findManageable(actor, parentId);
    if (parent.status !== 'active') throw new BadRequestException('Parent user is inactive');
    return parent;
  }

  private async assertEmailFree(tenantId: string, email: string) {
    const exists = await this.users.findOne({ where: { tenantId, email: email.toLowerCase() } });
    if (exists) throw new BadRequestException('Email is already in use');
  }
}
