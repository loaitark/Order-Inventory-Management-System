import { Decimal } from '@prisma/client/runtime/library';

export interface ProductEntity {
  id: string;
  sku: string;
  name: string;
  price: number;
  stockQuantity: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

type PrismaProductRecord = {
  id: string;
  sku: string;
  name: string;
  price: Decimal;
  stockQuantity: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export function toProductEntity(record: PrismaProductRecord): ProductEntity {
  return {
    id: record.id,
    sku: record.sku,
    name: record.name,
    price: record.price.toNumber(),
    stockQuantity: record.stockQuantity,
    isDeleted: record.isDeleted,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
