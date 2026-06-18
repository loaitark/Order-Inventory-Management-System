import { prisma } from '@database/client';
import { UserWithPassword, UserEntity } from '../entities/user.entity';

function mapUser(record: {
  id: string;
  email: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
}): UserWithPassword {
  return {
    id: record.id,
    email: record.email,
    password: record.password,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function mapUserWithoutPassword(record: {
  id: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}): UserEntity {
  return {
    id: record.id,
    email: record.email,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export class UserRepository {
  async create(email: string, hashedPassword: string): Promise<UserEntity> {
    const user = await prisma.user.create({
      data: { email, password: hashedPassword },
      select: { id: true, email: true, createdAt: true, updatedAt: true },
    });
    return mapUserWithoutPassword(user);
  }

  async findByEmail(email: string): Promise<UserWithPassword | null> {
    const user = await prisma.user.findUnique({ where: { email } });
    return user ? mapUser(user) : null;
  }

  async findById(id: string): Promise<UserEntity | null> {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, createdAt: true, updatedAt: true },
    });
    return user ? mapUserWithoutPassword(user) : null;
  }

  async exists(email: string): Promise<boolean> {
    const count = await prisma.user.count({ where: { email } });
    return count > 0;
  }

  async update(id: string, data: { email?: string; password?: string }): Promise<UserEntity> {
    const user = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, email: true, createdAt: true, updatedAt: true },
    });
    return mapUserWithoutPassword(user);
  }
}

export const userRepository = new UserRepository();
