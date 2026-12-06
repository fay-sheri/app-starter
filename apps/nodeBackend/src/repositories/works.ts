/**
CREATE TABLE works (
  id BIGSERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  cover VARCHAR(500) NOT NULL,
  author VARCHAR(100) NOT NULL,  
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_works_cursor ON works(created_at DESC, id DESC);
 */
import { pool } from "../lib/db.js";

export interface Work {
  id: string;
  title: string;
  cover: string;
  author: string;
  created_at: string;
}

export interface WorksPage {
  list: Work[];
  nextCursor: string | null;
}

export function decodeCursor(cursor: string) {
  const decoded = Buffer.from(cursor, "base64").toString();
  const [createdAt, id] = decoded.split("_");
  return { createdAt, id };
}

export function encodeCursor(createdAt: string, id: string) {
  // 统一转 UTC ISO 字符串
  const iso = new Date(createdAt).toISOString(); // 2026-11-10T08:43:18.000Z
  return Buffer.from(`${iso}_${id}`).toString("base64");
}

export async function findWorks(
  limit: number,
  cursor?: string,
  keyword?: string,
  searchField?: 'all' | 'title' | 'author',
): Promise<WorksPage> {
  const queryLimit = limit + 1;
  let query = `
      SELECT id, title, cover, author, created_at
      FROM works
    `;
  const params: (string | number)[] = [];
  let paramIndex = 1;

  const conditions: string[] = [];

  //搜索条件
  if (keyword) {
    const searchPattern = `%${keyword}%`;
    if (searchField === 'all') {
      conditions.push(
        `(title ILIKE $${paramIndex} OR author ILIKE $${paramIndex + 1} )`
      );
      params.push(searchPattern, searchPattern);
      paramIndex += 2;
    } else {
      //单独添加
      conditions.push(`${searchField} ILIKE $${paramIndex}`);
      params.push(searchPattern);
      paramIndex++;
    }
  }

  //游标条件
  if (cursor) {
    const { createdAt, id } = decodeCursor(cursor);
    conditions.push(`(created_at, id) < ($${paramIndex}::timestamptz, $${paramIndex + 1})`);
    params.push(createdAt, id);
    paramIndex += 2;
  }

  //拼接WHERE
  if (conditions.length > 0) {
    query += ` WHERE ${conditions.join(' AND ')}`;
  }
  query += ` ORDER BY created_at DESC, id DESC LIMIT $${paramIndex}`;
  params.push(queryLimit);

  const result = await pool.query<Work>(query, params);
  const rows = result.rows;

  const hasMore = rows.length > limit;
  const list = rows.slice(0, limit);
  const nextCursor = hasMore
    ? encodeCursor(
        String(list[list.length - 1].created_at),
        list[list.length - 1].id,
      )
    : null;

  return { list, nextCursor };
}

export interface CreateWorkInput {
  title: string;
  cover: string;
  author: string;
}

export async function createWork(input: CreateWorkInput): Promise<Work> {
  const query = `
      INSERT INTO works (title, cover, author)
      VALUES ($1, $2, $3)
      RETURNING id, title, cover, author, created_at
    `;
  const params = [input.title, input.cover, input.author];
  const result = await pool.query<Work>(query, params);
  return result.rows[0];
}
