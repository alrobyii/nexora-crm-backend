import { BadRequestException, ForbiddenException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as XLSX from 'xlsx';
import { Brackets, DataSource, EntityManager, In, Repository, SelectQueryBuilder } from 'typeorm';
import { HierarchyService } from '../users/hierarchy.service';
import { LeadComment } from '../entities/lead-comment.entity';
import { Lead } from '../entities/lead.entity';
import { LeadHistory } from '../entities/lead-history.entity';
import { LeadNote } from '../entities/lead-note.entity';
import { LeadTask } from '../entities/lead-task.entity';
import { User } from '../entities/user.entity';
import { AssignLeadsDto, BulkStatusDto, BulkTargetDto, CreateLeadDto, LeadFilterDto, ListLeadsQuery, UpdateLeadDto } from './lead.dto';
import { cellText, digitsOnly, excelToDate, htmlToText, mapImportRow } from './lead-import';

const LEAD_FIELD_KEYS = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'whatsapp',
  'fax',
  'company',
  'country',
  'city',
  'source',
  'campaign',
  'affiliate',
] as const;
type LeadFieldKey = (typeof LEAD_FIELD_KEYS)[number];
type LeadFieldValues = Record<LeadFieldKey, string | null>;

const MAX_IMPORT_ROWS = 5000;
const MAX_BULK_TARGETS = 10000;
const BULK_CHUNK = 500;

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Allocates the next 6-digit lead number for a tenant. Must run inside a transaction. */
export async function nextLeadNo(manager: EntityManager, tenantId: string): Promise<string> {
  const rows: { lead_seq: number }[] = await manager.query(
    'SELECT lead_seq FROM tenants WHERE id = $1 FOR UPDATE',
    [tenantId],
  );
  if (rows.length === 0) throw new NotFoundException('Tenant not found');
  const next = Number(rows[0].lead_seq) + 1;
  if (next > 999999) throw new BadRequestException('Lead number range is exhausted');
  await manager.query('UPDATE tenants SET lead_seq = $2 WHERE id = $1', [tenantId, next]);
  return String(next).padStart(6, '0');
}

@Injectable()
export class LeadsService {
  constructor(
    @InjectRepository(Lead) private readonly leads: Repository<Lead>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(LeadComment) private readonly comments: Repository<LeadComment>,
    @InjectRepository(LeadNote) private readonly notes: Repository<LeadNote>,
    @InjectRepository(LeadHistory) private readonly history: Repository<LeadHistory>,
    @InjectRepository(LeadTask) private readonly tasks: Repository<LeadTask>,
    private readonly hierarchy: HierarchyService,
    private readonly dataSource: DataSource,
  ) {}

  /** Leads the actor may see: all for super admins, their team for admins/managers, own for sales. */
  private async visibleLeads(actor: User): Promise<SelectQueryBuilder<Lead>> {
    const qb = this.leads.createQueryBuilder('l').where('l.tenantId = :tenantId', { tenantId: actor.tenantId });
    const ownerIds = await this.hierarchy.visibleOwnerIds(actor);
    if (ownerIds) qb.andWhere('l.ownerId IN (:...ownerIds)', { ownerIds });
    return qb;
  }

  async findVisible(actor: User, id: string): Promise<Lead> {
    const lead = await (await this.visibleLeads(actor)).andWhere('l.id = :id', { id }).getOne();
    if (!lead) throw new NotFoundException('Lead not found');
    return lead;
  }

  /** Applies the shared lead filters; `tenantId` scopes the origin subquery. */
  private applyFilters(qb: SelectQueryBuilder<Lead>, f: LeadFilterDto, tenantId: string): SelectQueryBuilder<Lead> {
    if (f.search?.trim()) {
      const term = `%${f.search.trim()}%`;
      qb.andWhere(
        new Brackets((b) =>
          b
            .where('l.firstName ILIKE :term', { term })
            .orWhere('l.lastName ILIKE :term', { term })
            .orWhere('l.email ILIKE :term', { term })
            .orWhere('l.phone ILIKE :term', { term })
            .orWhere('l.leadNo ILIKE :term', { term }),
        ),
      );
    }
    if (f.status) qb.andWhere('l.status = :status', { status: f.status });
    if (f.ownerId) qb.andWhere('l.ownerId = :ownerId', { ownerId: f.ownerId });
    if (f.campaign) qb.andWhere('l.campaign = :campaign', { campaign: f.campaign });
    if (f.affiliate) qb.andWhere('l.affiliate = :affiliate', { affiliate: f.affiliate });
    if (f.source) qb.andWhere('l.source = :source', { source: f.source });
    if (f.country) qb.andWhere('l.country = :country', { country: f.country });
    if (f.createdFrom) qb.andWhere('l.createdAt >= :createdFrom', { createdFrom: new Date(f.createdFrom) });
    if (f.createdTo) {
      const end = new Date(f.createdTo);
      // A date-only value includes the whole day.
      if (f.createdTo.length === 10) end.setUTCDate(end.getUTCDate() + 1);
      qb.andWhere('l.createdAt < :createdTo', { createdTo: end });
    }
    if (f.origin === 'imported') {
      qb.andWhere("l.id IN (SELECT h.lead_id FROM lead_history h WHERE h.tenant_id = :tenantId AND h.action = 'imported')", { tenantId });
    }
    return qb;
  }

  async list(actor: User, query: ListLeadsQuery) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const qb = this.applyFilters(
      (await this.visibleLeads(actor)).orderBy('l.createdAt', 'DESC').skip((page - 1) * pageSize).take(pageSize),
      query,
      actor.tenantId,
    );

    const [items, total] = await qb.getManyAndCount();
    const owners = await this.userNames(items.map((l) => l.ownerId));
    return { data: items.map((l) => this.toRow(l, owners)), total, page, pageSize };
  }

  async detail(actor: User, id: string) {
    const lead = await this.findVisible(actor, id);
    const [comments, notes, tasks, history] = await Promise.all([
      this.comments.find({ where: { leadId: id }, order: { createdAt: 'DESC' } }),
      this.notes.find({ where: { leadId: id }, order: { createdAt: 'DESC' } }),
      this.tasks.find({ where: { leadId: id }, order: { dueAt: 'ASC' } }),
      this.history.find({ where: { leadId: id }, order: { createdAt: 'DESC' }, take: 200 }),
    ]);

    const names = await this.userNames([
      lead.ownerId,
      lead.createdById,
      ...comments.map((c) => c.authorId),
      ...notes.map((n) => n.authorId),
      ...history.map((h) => h.actorId),
    ]);

    return {
      lead: this.toRow(lead, names),
      createdByName: lead.createdById ? names.get(lead.createdById) ?? null : null,
      comments: comments.map((c) => ({ id: c.id, body: c.body, authorName: this.nameOf(names, c.authorId), createdAt: c.createdAt })),
      notes: notes.map((n) => ({ id: n.id, body: n.body, authorName: this.nameOf(names, n.authorId), createdAt: n.createdAt })),
      tasks: tasks.map((t) => ({ id: t.id, title: t.title, description: t.description, dueAt: t.dueAt, remindAt: t.remindAt, status: t.status })),
      history: history.map((h) => ({ id: h.id, action: h.action, details: h.details, actorName: this.nameOf(names, h.actorId), createdAt: h.createdAt })),
    };
  }

  async create(actor: User, dto: CreateLeadDto) {
    if (!dto.firstName?.trim()) throw new BadRequestException('First name is required');
    const owner = await this.ensureAssignable(actor, dto.ownerId ?? actor.id);

    const lead = await this.dataSource.transaction(async (manager) => {
      const leadNo = await nextLeadNo(manager, actor.tenantId);
      const saved = await manager.save(
        manager.create(Lead, {
          ...this.normalizeFields(dto),
          firstName: dto.firstName.trim(),
          tenantId: actor.tenantId,
          leadNo,
          status: 'new',
          ownerId: owner.id,
          createdById: actor.id,
        }),
      );
      await manager.insert(LeadHistory, this.historyEntry(saved, actor, 'created', { leadNo }));
      return saved;
    });
    return this.toRow(lead, await this.userNames([lead.ownerId]));
  }

  async update(actor: User, id: string, dto: UpdateLeadDto) {
    const lead = await this.findVisible(actor, id);
    const changes = this.applyFields(lead, dto);
    if (Object.keys(changes).length === 0) return this.toRow(lead, await this.userNames([lead.ownerId]));

    await this.dataSource.transaction(async (manager) => {
      await manager.save(lead);
      await manager.insert(LeadHistory, this.historyEntry(lead, actor, 'updated', { changes }));
    });
    return this.toRow(lead, await this.userNames([lead.ownerId]));
  }

  async changeStatus(actor: User, id: string, status: string) {
    const lead = await this.findVisible(actor, id);
    if (lead.status === status) return this.toRow(lead, await this.userNames([lead.ownerId]));
    const from = lead.status;
    lead.status = status;

    await this.dataSource.transaction(async (manager) => {
      await manager.save(lead);
      await manager.insert(LeadHistory, this.historyEntry(lead, actor, 'status_changed', { from, to: status }));
    });
    return this.toRow(lead, await this.userNames([lead.ownerId]));
  }

  /** Leads targeted by IDs or by filter, limited to what the actor can see. */
  private async targetLeads(actor: User, target: BulkTargetDto): Promise<{ leads: Lead[]; requested: number }> {
    const qb = await this.visibleLeads(actor);
    if (target.leadIds?.length) {
      const ids = [...new Set(target.leadIds)];
      const leads = await qb.andWhere('l.id IN (:...ids)', { ids }).getMany();
      return { leads, requested: ids.length };
    }
    if (!target.filter) throw new BadRequestException('Select at least one lead');
    const leads = await this.applyFilters(qb, target.filter, actor.tenantId).take(MAX_BULK_TARGETS + 1).getMany();
    if (leads.length > MAX_BULK_TARGETS) throw new BadRequestException(`Too many leads (over ${MAX_BULK_TARGETS}); narrow the filter`);
    return { leads, requested: leads.length };
  }

  async assign(actor: User, dto: AssignLeadsDto) {
    const owner = await this.ensureAssignable(actor, dto.ownerId);
    const { leads, requested } = await this.targetLeads(actor, dto);
    const toMove = leads.filter((lead) => lead.ownerId !== owner.id);

    await this.dataSource.transaction(async (manager) => {
      for (const part of chunk(toMove, BULK_CHUNK)) {
        await manager.update(Lead, { id: In(part.map((l) => l.id)) }, { ownerId: owner.id });
        await manager.insert(
          LeadHistory,
          part.map((lead) => this.historyEntry(lead, actor, 'assigned', { from: lead.ownerId, to: owner.id })),
        );
      }
    });
    return { updated: toMove.length, skipped: requested - leads.length };
  }

  async bulkStatus(actor: User, dto: BulkStatusDto) {
    const { leads } = await this.targetLeads(actor, dto);
    const toChange = leads.filter((lead) => lead.status !== dto.status);

    await this.dataSource.transaction(async (manager) => {
      for (const part of chunk(toChange, BULK_CHUNK)) {
        await manager.update(Lead, { id: In(part.map((l) => l.id)) }, { status: dto.status });
        await manager.insert(
          LeadHistory,
          part.map((lead) => this.historyEntry(lead, actor, 'status_changed', { from: lead.status, to: dto.status })),
        );
      }
    });
    return { updated: toChange.length, unchanged: leads.length - toChange.length };
  }

  async bulkDelete(actor: User, dto: BulkTargetDto) {
    const { leads } = await this.targetLeads(actor, dto);
    await this.dataSource.transaction(async (manager) => {
      for (const part of chunk(leads, BULK_CHUNK)) {
        await manager.delete(Lead, { tenantId: actor.tenantId, id: In(part.map((l) => l.id)) });
      }
    });
    return { deleted: leads.length };
  }

  async addComment(actor: User, id: string, body: string) {
    const lead = await this.findVisible(actor, id);
    const comment = await this.comments.save(
      this.comments.create({ tenantId: actor.tenantId, leadId: lead.id, authorId: actor.id, body: body.trim() }),
    );
    await this.history.insert(this.historyEntry(lead, actor, 'comment_added', { commentId: comment.id }));
    return { id: comment.id, body: comment.body, authorName: actor.name, createdAt: comment.createdAt };
  }

  async addNote(actor: User, id: string, body: string) {
    const lead = await this.findVisible(actor, id);
    const note = await this.notes.save(
      this.notes.create({ tenantId: actor.tenantId, leadId: lead.id, authorId: actor.id, body: body.trim() }),
    );
    await this.history.insert(this.historyEntry(lead, actor, 'note_added', { noteId: note.id }));
    return { id: note.id, body: note.body, authorName: actor.name, createdAt: note.createdAt };
  }

  async remove(actor: User, id: string) {
    const lead = await this.findVisible(actor, id);
    await this.leads.delete({ id: lead.id, tenantId: actor.tenantId });
    return { deleted: true };
  }

  async stats(actor: User) {
    const base = async () => (await this.visibleLeads(actor));
    const total = await (await base()).getCount();

    const byStatus: { status: string; count: string }[] = await (await base())
      .select('l.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('l.status')
      .getRawMany();

    const byCampaign: { name: string; count: string }[] = await (await base())
      .select("COALESCE(l.campaign, 'Unassigned')", 'name')
      .addSelect('COUNT(*)', 'count')
      .groupBy("COALESCE(l.campaign, 'Unassigned')")
      .getRawMany();

    const byAffiliate: { name: string; count: string }[] = await (await base())
      .select("COALESCE(l.affiliate, 'Unassigned')", 'name')
      .addSelect('COUNT(*)', 'count')
      .groupBy("COALESCE(l.affiliate, 'Unassigned')")
      .getRawMany();

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const newToday = await (await base()).andWhere('l.createdAt >= :start', { start: startOfToday }).getCount();

    const ownerIds = await this.hierarchy.visibleOwnerIds(actor);
    const teamSize = ownerIds ? ownerIds.length : await this.users.count({ where: { tenantId: actor.tenantId } });

    return {
      total,
      newToday,
      teamSize,
      byStatus: byStatus.map((r) => ({ status: r.status, count: Number(r.count) })),
      byCampaign: byCampaign.map((r) => ({ name: r.name, count: Number(r.count) })).sort((a, b) => b.count - a.count),
      byAffiliate: byAffiliate.map((r) => ({ name: r.name, count: Number(r.count) })).sort((a, b) => b.count - a.count),
    };
  }

  async exportLeads(actor: User, format: 'csv' | 'xlsx') {
    const leads = await (await this.visibleLeads(actor)).orderBy('l.leadNo', 'ASC').getMany();
    const owners = await this.userNames(leads.map((l) => l.ownerId));
    const rows = leads.map((l) => ({
      'Lead ID': l.leadNo,
      'First Name': l.firstName,
      'Last Name': l.lastName ?? '',
      Email: l.email ?? '',
      Phone: l.phone ?? '',
      WhatsApp: l.whatsapp ?? '',
      Fax: l.fax ?? '',
      Company: l.company ?? '',
      Country: l.country ?? '',
      City: l.city ?? '',
      Status: l.status,
      Source: l.source ?? '',
      Campaign: l.campaign ?? '',
      Affiliate: l.affiliate ?? '',
      Owner: owners.get(l.ownerId) ?? '',
      'Created At': l.createdAt.toISOString(),
      'Updated At': l.updatedAt.toISOString(),
    }));

    const sheet = XLSX.utils.json_to_sheet(rows);
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'csv') {
      return new StreamableFile(Buffer.from(XLSX.utils.sheet_to_csv(sheet), 'utf-8'), {
        type: 'text/csv; charset=utf-8',
        disposition: `attachment; filename="leads-${stamp}.csv"`,
      });
    }
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Leads');
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    return new StreamableFile(buffer, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="leads-${stamp}.xlsx"`,
    });
  }

  /** Imports a notes export: one row per note, grouped into one lead per phone or email. */
  private async importNotesExport(actor: User, rows: Record<string, unknown>[]) {
    const ownerIds = await this.hierarchy.visibleOwnerIds(actor);
    const reachable = await this.users.find({
      where: ownerIds ? { tenantId: actor.tenantId, id: In(ownerIds) } : { tenantId: actor.tenantId },
    });
    const userByName = new Map<string, string>(
      reachable.filter((u) => u.status === 'active').map((u): [string, string] => [u.name.trim().toLowerCase(), u.id]),
    );
    const unmatchedNames = new Set<string>();
    const idForName = (name: string): string | null => {
      const value = cellText(name);
      if (!value) return null;
      const found = userByName.get(value.toLowerCase());
      if (!found) unmatchedNames.add(value);
      return found ?? null;
    };

    const existing: { phone: string | null; email: string | null }[] = await this.dataSource.query(
      'SELECT phone, lower(email) AS email FROM leads WHERE tenant_id = $1',
      [actor.tenantId],
    );
    const knownPhones = new Set(existing.map((r) => digitsOnly(r.phone)).filter(Boolean));
    const knownEmails = new Set(existing.map((r) => cellText(r.email)).filter(Boolean));

    const grouped = new Map<string, Record<string, unknown>[]>();
    let unkeyed = 0;
    for (const row of rows) {
      const phone = digitsOnly(row['Phone']);
      const email = cellText(row['Email']).toLowerCase();
      const name = `${cellText(row['First Name'])} ${cellText(row['Last Name'])}`.trim().toLowerCase();
      const key = phone ? `p:${phone}` : email ? `e:${email}` : name ? `n:${name}` : null;
      if (!key) {
        unkeyed++;
        continue;
      }
      const list = grouped.get(key);
      if (list) list.push(row);
      else grouped.set(key, [row]);
    }

    let duplicates = 0;
    const toCreate: {
      fields: Omit<Lead, 'id' | 'tenantId' | 'leadNo' | 'ownerId' | 'createdById' | 'createdAt' | 'updatedAt'>;
      ownerId: string;
      createdAt: Date;
      notes: { body: string; authorId: string; createdAt: Date }[];
    }[] = [];

    for (const list of grouped.values()) {
      const byNoteTime = [...list].sort(
        (a, b) => (excelToDate(a['Created Time (Notes)'])?.getTime() ?? 0) - (excelToDate(b['Created Time (Notes)'])?.getTime() ?? 0),
      );
      const base = byNoteTime[0];
      const phone = digitsOnly(base['Phone']);
      const email = cellText(base['Email']).toLowerCase();
      if ((phone && knownPhones.has(phone)) || (email && knownEmails.has(email))) {
        duplicates++;
        continue;
      }

      const createdAt = excelToDate(base['Created Time']) ?? new Date();
      const status = [...byNoteTime].reverse().map((r) => cellText(r['Lead Status'])).find(Boolean) ?? 'new';
      const ownerName = byNoteTime.map((r) => cellText(r['Lead Owner'])).find(Boolean) ?? '';
      const ownerId = idForName(ownerName) ?? actor.id;
      const notes = byNoteTime.flatMap((r) => {
        const body = htmlToText(cellText(r['Note Content']));
        if (!body) return [];
        const authorId = idForName(cellText(r['Note Owner'])) ?? actor.id;
        return [{ body, authorId, createdAt: excelToDate(r['Created Time (Notes)']) ?? createdAt }];
      });

      toCreate.push({
        fields: {
          firstName: cellText(base['First Name']) || cellText(base['Last Name']) || '(no name)',
          lastName: cellText(base['Last Name']) || null,
          email: email || null,
          phone: cellText(base['Phone']) || null,
          whatsapp: null,
          fax: cellText(base['Fax']) || null,
          company: cellText(base['Company']) || null,
          country: null,
          city: null,
          status,
          source: cellText(base['Lead Source']) || null,
          campaign: cellText(base['Campaign']) || cellText(base['Campaign Name']) || cellText(base['Lead Source']) || null,
          affiliate: null,
        },
        ownerId,
        createdAt,
        notes,
      });
    }

    await this.dataSource.transaction(async (manager) => {
      for (const item of toCreate) {
        const leadNo = await nextLeadNo(manager, actor.tenantId);
        const saved = await manager.save(
          manager.create(Lead, {
            ...item.fields,
            tenantId: actor.tenantId,
            leadNo,
            ownerId: item.ownerId,
            createdById: actor.id,
            createdAt: item.createdAt,
          }),
        );
        if (item.notes.length > 0) {
          await manager.insert(
            LeadNote,
            item.notes.map((n) => ({ tenantId: actor.tenantId, leadId: saved.id, authorId: n.authorId, body: n.body, createdAt: n.createdAt })),
          );
        }
        await manager.insert(LeadHistory, this.historyEntry(saved, actor, 'imported', { leadNo }));
      }
    });

    const warnings = [...unmatchedNames].map((name) => `User "${name}" not found in CRM, assigned to you`);
    return {
      created: toCreate.length,
      duplicates,
      skipped: unkeyed > 0 ? [`${unkeyed} rows without phone, email or name`] : [],
      warnings: warnings.slice(0, 100),
    };
  }

  async importLeads(actor: User, file: Buffer) {
    const workbook = XLSX.read(file, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) throw new BadRequestException('The file contains no sheets');
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    if (rows.length > MAX_IMPORT_ROWS) throw new BadRequestException(`Import is limited to ${MAX_IMPORT_ROWS} rows`);
    if (rows.length > 0 && 'Note Content' in rows[0]) return this.importNotesExport(actor, rows);

    const ownerIds = await this.hierarchy.visibleOwnerIds(actor);
    const reachable = await this.users.find({
      where: ownerIds ? { tenantId: actor.tenantId, id: In(ownerIds) } : { tenantId: actor.tenantId },
    });
    const ownerByEmail = new Map<string, string>(
      reachable.filter((u) => u.status === 'active').map((u): [string, string] => [u.email.toLowerCase(), u.id]),
    );

    const skipped: string[] = [];
    const warnings: string[] = [];
    let created = 0;

    await this.dataSource.transaction(async (manager) => {
      for (let i = 0; i < rows.length; i++) {
        const row = mapImportRow(rows[i]);
        const rowLabel = `Row ${i + 2}`;
        if (!row) {
          skipped.push(`${rowLabel}: missing name`);
          continue;
        }

        let ownerId = actor.id;
        if (row.ownerEmail) {
          const found = ownerByEmail.get(row.ownerEmail);
          if (found) ownerId = found;
          else warnings.push(`${rowLabel}: owner ${row.ownerEmail} is outside your team, assigned to you`);
        }

        const { ownerEmail: _ownerEmail, ...fields } = row;
        const leadNo = await nextLeadNo(manager, actor.tenantId);
        const saved = await manager.save(
          manager.create(Lead, { ...fields, tenantId: actor.tenantId, leadNo, ownerId, createdById: actor.id }),
        );
        await manager.insert(LeadHistory, this.historyEntry(saved, actor, 'imported', { leadNo }));
        created++;
      }
    });

    return { created, skipped, warnings: warnings.slice(0, 100) };
  }

  /** Target owner must exist, be active, and be inside the actor's team. */
  private async ensureAssignable(actor: User, ownerId: string): Promise<User> {
    const ids = await this.hierarchy.visibleOwnerIds(actor);
    if (ids && !ids.includes(ownerId)) throw new ForbiddenException('Owner is outside your team');
    const owner = await this.users.findOne({ where: { id: ownerId, tenantId: actor.tenantId, status: 'active' } });
    if (!owner) throw new BadRequestException('Owner not found');
    return owner;
  }

  private normalizeFields(dto: Partial<LeadFieldValues>): Partial<LeadFieldValues> {
    const out: Partial<LeadFieldValues> = {};
    for (const key of LEAD_FIELD_KEYS) {
      const value = dto[key];
      if (value === undefined) continue;
      out[key] = typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
    }
    return out;
  }

  /** Applies provided fields and returns what changed, for the history log. */
  private applyFields(lead: Lead, dto: UpdateLeadDto): Record<string, { from: unknown; to: unknown }> {
    const target = lead as unknown as LeadFieldValues;
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    const next = this.normalizeFields(dto as Partial<LeadFieldValues>);

    for (const key of LEAD_FIELD_KEYS) {
      if (!(key in next)) continue;
      const value = next[key] ?? null;
      if (key === 'firstName' && value === null) continue;
      if (target[key] !== value) {
        changes[key] = { from: target[key], to: value };
        target[key] = value;
      }
    }
    return changes;
  }

  private historyEntry(lead: Lead, actor: User, action: string, details: Record<string, unknown>) {
    return { tenantId: actor.tenantId, leadId: lead.id, actorId: actor.id, action, details };
  }

  private toRow(lead: Lead, owners: Map<string, string>) {
    return {
      id: lead.id,
      leadNo: lead.leadNo,
      name: [lead.firstName, lead.lastName].filter(Boolean).join(' '),
      firstName: lead.firstName,
      lastName: lead.lastName,
      email: lead.email,
      phone: lead.phone,
      whatsapp: lead.whatsapp,
      fax: lead.fax,
      company: lead.company,
      country: lead.country,
      city: lead.city,
      status: lead.status,
      source: lead.source,
      campaign: lead.campaign,
      affiliate: lead.affiliate,
      ownerId: lead.ownerId,
      ownerName: owners.get(lead.ownerId) ?? '',
      createdAt: lead.createdAt,
      updatedAt: lead.updatedAt,
    };
  }

  private async userNames(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (unique.length === 0) return new Map();
    const rows = await this.users.find({ where: { id: In(unique) }, select: ['id', 'name'] });
    return new Map(rows.map((u): [string, string] => [u.id, u.name]));
  }

  private nameOf(names: Map<string, string>, id: string | null): string {
    return (id && names.get(id)) || 'System';
  }
}
