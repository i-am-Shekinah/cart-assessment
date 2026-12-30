import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import jwt from 'jsonwebtoken';

import {
  loginSchema,
  registerSchema,
} from '../src/modules/auth/auth.validation.js';
import {
  createProductSchema,
  updateProductSchema,
} from '../src/modules/products/products.validation.js';
import { toTitleCase } from '../src/utils/format-name.js';
import { comparePassword, hashPassword } from '../src/utils/hash.js';
import { generateToken } from '../src/utils/jwt.js';

describe('toTitleCase', () => {
  it('normalizes whitespace and capitalization', () => {
    assert.equal(toTitleCase('  home   appliances '), 'Home Appliances');
    assert.equal(toTitleCase('ELECTRONICS'), 'Electronics');
  });
});

describe('password hashing', () => {
  it('hashes and verifies matching passwords', async () => {
    const hash = await hashPassword('s3cr3t-pass');
    assert.notEqual(hash, 's3cr3t-pass');
    assert.equal(await comparePassword('s3cr3t-pass', hash), true);
    assert.equal(await comparePassword('wrong-pass', hash), false);
  });
});

describe('generateToken', () => {
  it('throws when JWT_SECRET is missing', () => {
    const previous = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      assert.throws(
        () => generateToken({ userId: 'u1', username: 'alice' }),
        /JWT secret key is not defined/
      );
    } finally {
      if (previous !== undefined) process.env.JWT_SECRET = previous;
    }
  });

  it('signs a verifiable JWT payload', () => {
    const previous = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-jwt-secret-value';
    try {
      const token = generateToken({ userId: 'u1', username: 'alice' });
      const decoded = jwt.verify(token, 'test-jwt-secret-value') as {
        userId: string;
        username: string;
      };
      assert.equal(decoded.userId, 'u1');
      assert.equal(decoded.username, 'alice');
    } finally {
      if (previous !== undefined) {
        process.env.JWT_SECRET = previous;
      } else {
        delete process.env.JWT_SECRET;
      }
    }
  });
});

describe('auth validation schemas', () => {
  it('accepts a valid registration payload and rejects weak inputs', () => {
    const valid = registerSchema.safeParse({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      username: 'ada',
      password: 'password123',
    });
    assert.equal(valid.success, true);

    const invalid = registerSchema.safeParse({
      firstName: '',
      lastName: 'Lovelace',
      email: 'not-an-email',
      username: 'a',
      password: '123',
    });
    assert.equal(invalid.success, false);
  });

  it('validates login payloads', () => {
    assert.equal(
      loginSchema.safeParse({ username: 'ada', password: 'password123' }).success,
      true
    );
    assert.equal(
      loginSchema.safeParse({ username: 'ad', password: '123' }).success,
      false
    );
  });
});

describe('product validation schemas', () => {
  it('transforms category to title case and validates positive prices', () => {
    const parsed = createProductSchema.parse({
      name: 'Mechanical Keyboard',
      price: 99.99,
      category: '  computer   accessories ',
    });
    assert.equal(parsed.category, 'Computer Accessories');

    const bad = createProductSchema.safeParse({
      name: 'Bad Product',
      price: -10,
      category: 'Tech',
    });
    assert.equal(bad.success, false);
  });

  it('allows partial updates and normalizes provided category', () => {
    const parsed = updateProductSchema.parse({ category: 'smart home' });
    assert.equal(parsed.category, 'Smart Home');
    assert.equal(updateProductSchema.safeParse({}).success, true);
  });
});
