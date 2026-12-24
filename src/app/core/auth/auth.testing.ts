import { Session, User } from './auth.models';

/** Session for the tests: an active company user, with the given changes. */
export function testSession(user: Partial<User> = {}, session: Partial<Session> = {}): Session {
  return {
    token: 'jwt',
    user: {
      id: 'u1',
      name: 'Rosa Quispe',
      email: 'rosa@correo.pe',
      role: 'ADMIN',
      hasPassword: true,
      mustChangePassword: false,
      termsVersion: '2026-12-24',
      ...user,
    },
    company: { name: 'Frutos del Valle', status: 'ACTIVE' },
    profileComplete: true,
    ...session,
  };
}
