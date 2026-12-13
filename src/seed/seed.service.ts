import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, Repository } from 'typeorm';
import { User } from '../entities/user.entity';

interface DemoUser {
  key: string;
  name: string;
  email: string;
  role: 'super_admin' | 'admin' | 'manager' | 'sales';
  parent?: string;
}

const DEMO_USERS: DemoUser[] = [
  { key: 'superadmin', name: 'Super Admin', email: 'superadmin@nexora.local', role: 'super_admin' },
  { key: 'admin', name: 'Admin', email: 'admin@nexora.local', role: 'admin', parent: 'superadmin' },
  { key: 'manager', name: 'Manager', email: 'manager@nexora.local', role: 'manager', parent: 'admin' },
  { key: 'sales1', name: 'Sales One', email: 'sales1@nexora.local', role: 'sales', parent: 'manager' },
  { key: 'sales2', name: 'Sales Two', email: 'sales2@nexora.local', role: 'sales', parent: 'manager' },
];

/** Creates a demo tenant and users on first start when no user has a password yet. */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.SEED_DEMO === 'false') return;

    const [{ n }] = await this.dataSource.query(
      'SELECT COUNT(*)::int AS n FROM users WHERE password_hash IS NOT NULL',
    );
    if (n > 0) return;

    const password = process.env.SEED_PASSWORD || 'Password123!';
    const passwordHash = await bcrypt.hash(password, 10);
    const superAdminHash = await bcrypt.hash(process.env.SUPERADMIN_PASSWORD || password, 10);

    const [tenant] = await this.dataSource.query(
      `INSERT INTO tenants (name, domain, status)
       VALUES ('Nexora Demo', 'nexora.local', 'active')
       ON CONFLICT (domain) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
    );
    const tenantId: string = tenant.id;

    const ids = new Map<string, string>();
    for (const spec of DEMO_USERS) {
      const parentId = spec.parent ? ids.get(spec.parent) ?? null : null;
      const hash = spec.role === 'super_admin' ? superAdminHash : passwordHash;
      const existing = await this.users.findOne({ where: { tenantId, email: spec.email } });
      if (existing) {
        await this.users.update(existing.id, { name: spec.name, role: spec.role, parentId, status: 'active', passwordHash: hash });
        ids.set(spec.key, existing.id);
        continue;
      }
      const saved = await this.users.save(
        this.users.create({
          tenantId,
          parentId,
          email: spec.email,
          name: spec.name,
          role: spec.role,
          scope: null,
          status: 'active',
          passwordHash: hash,
        }),
      );
      ids.set(spec.key, saved.id);
    }

    this.logger.log(`Demo tenant nexora.local seeded. Login with any demo email and password "${password}".`);
  }
}
