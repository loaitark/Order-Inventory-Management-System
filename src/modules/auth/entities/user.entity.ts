export interface UserEntity {
  id: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserWithPassword extends UserEntity {
  password: string;
}

export interface PublicUser {
  id: string;
  email: string;
  createdAt?: Date;
}

export function toPublicUser(user: UserEntity): PublicUser {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export function toLoginUser(user: UserEntity): PublicUser {
  return {
    id: user.id,
    email: user.email,
  };
}
