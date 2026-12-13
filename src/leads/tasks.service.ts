import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThanOrEqual, Repository } from 'typeorm';
import { Lead } from '../entities/lead.entity';
import { LeadHistory } from '../entities/lead-history.entity';
import { LeadTask } from '../entities/lead-task.entity';
import { User } from '../entities/user.entity';
import { LeadsService } from './leads.service';
import { CalendarQuery, CreateTaskDto, UpdateTaskDto } from './lead.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(LeadTask) private readonly tasks: Repository<LeadTask>,
    @InjectRepository(Lead) private readonly leads: Repository<Lead>,
    @InjectRepository(LeadHistory) private readonly history: Repository<LeadHistory>,
    private readonly leadsService: LeadsService,
  ) {}

  /** Tasks belong to the creator and are attached to a lead the creator can see. */
  async create(actor: User, leadId: string, dto: CreateTaskDto) {
    const lead = await this.leadsService.findVisible(actor, leadId);
    const dueAt = new Date(dto.dueAt);
    const remindAt = dto.remindAt ? new Date(dto.remindAt) : null;
    if (remindAt && remindAt > dueAt) throw new BadRequestException('Reminder must be before the due date');

    const task = await this.tasks.save(
      this.tasks.create({
        tenantId: actor.tenantId,
        leadId: lead.id,
        ownerId: actor.id,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? null,
        dueAt,
        remindAt,
        reminderSent: false,
        status: 'open',
      }),
    );
    await this.history.insert({
      tenantId: actor.tenantId,
      leadId: lead.id,
      actorId: actor.id,
      action: 'task_created',
      details: { taskId: task.id, title: task.title, dueAt: dueAt.toISOString() },
    });
    return this.toDto(task, lead.leadNo, lead.firstName);
  }

  /** Calendar view: the actor's own tasks, optionally limited to a date range. */
  async listMine(actor: User, query: CalendarQuery) {
    const qb = this.tasks
      .createQueryBuilder('t')
      .innerJoin(Lead, 'l', 'l.id = t.leadId')
      .addSelect(['l.leadNo', 'l.firstName', 'l.lastName'])
      .where('t.ownerId = :ownerId', { ownerId: actor.id })
      .orderBy('t.dueAt', 'ASC');
    if (query.from) qb.andWhere('t.dueAt >= :from', { from: new Date(query.from) });
    if (query.to) qb.andWhere('t.dueAt <= :to', { to: new Date(query.to) });

    const rows = await qb.getMany();
    const leadsById = await this.leadInfo(rows.map((t) => t.leadId));
    return rows.map((t) => {
      const info = leadsById.get(t.leadId);
      return this.toDto(t, info?.leadNo ?? '', info?.name ?? '');
    });
  }

  async update(actor: User, id: string, dto: UpdateTaskDto) {
    const task = await this.tasks.findOne({ where: { id, ownerId: actor.id } });
    if (!task) throw new NotFoundException('Task not found');
    task.status = dto.status;
    await this.tasks.save(task);
    const info = (await this.leadInfo([task.leadId])).get(task.leadId);
    return this.toDto(task, info?.leadNo ?? '', info?.name ?? '');
  }

  /** Returns due reminders once and marks them as sent. Called by the client poll. */
  async dueReminders(actor: User) {
    const now = new Date();
    const due = await this.tasks.find({
      where: { ownerId: actor.id, status: 'open', reminderSent: false, remindAt: LessThanOrEqual(now) },
      order: { remindAt: 'ASC' },
    });
    if (due.length === 0) return [];

    await this.tasks.update({ id: In(due.map((t) => t.id)) }, { reminderSent: true });
    const info = await this.leadInfo(due.map((t) => t.leadId));
    return due.map((t) => {
      const lead = info.get(t.leadId);
      return { ...this.toDto(t, lead?.leadNo ?? '', lead?.name ?? ''), reminderSent: true };
    });
  }

  private async leadInfo(ids: string[]): Promise<Map<string, { leadNo: string; name: string }>> {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.leads.find({ where: { id: In(unique) }, select: ['id', 'leadNo', 'firstName', 'lastName'] });
    return new Map(
      rows.map((l): [string, { leadNo: string; name: string }] => [
        l.id,
        { leadNo: l.leadNo, name: [l.firstName, l.lastName].filter(Boolean).join(' ') },
      ]),
    );
  }

  private toDto(task: LeadTask, leadNo: string, leadName: string) {
    return {
      id: task.id,
      leadId: task.leadId,
      leadNo,
      leadName,
      title: task.title,
      description: task.description,
      dueAt: task.dueAt,
      remindAt: task.remindAt,
      reminderSent: task.reminderSent,
      status: task.status,
    };
  }
}
