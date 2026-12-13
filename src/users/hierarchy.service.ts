import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../common/permissions';
import { User } from '../entities/user.entity';

@Injectable()
export class HierarchyService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  /** The user plus every user below them in the tree. */
  async subtreeIds(rootId: string): Promise<string[]> {
    const rows: { id: string }[] = await this.users.query(
      `WITH RECURSIVE tree AS (
         SELECT id FROM users WHERE id = $1
         UNION ALL
         SELECT u.id FROM users u JOIN tree t ON u.parent_id = t.id
       )
       SELECT id FROM tree`,
      [rootId],
    );
    return rows.map((r) => r.id);
  }

  /** Owner ids whose leads/users the actor may see. `null` means the whole tenant. */
  async visibleOwnerIds(actor: User): Promise<string[] | null> {
    if (actor.role === Role.SUPER_ADMIN) return null;
    if (actor.role === Role.SALES) return [actor.id];
    return this.subtreeIds(actor.id);
  }
}
