import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { AuthUser, Region, UserRole } from '../common/types';
import { CreateFeedbackDto } from './feedback.dto';

export interface FeedbackEntryView {
  id: string;
  authorName: string;
  role: UserRole;
  rating: number;
  category: string;
  region: Region;
  comment: string;
  createdAt: string;
}

export interface FeedbackOverview {
  averageRating: number;
  totalCount: number;
  myFeedback: FeedbackEntryView[];
  recentFeedback: FeedbackEntryView[];
}

interface FeedbackRow extends Record<string, unknown> {
  id: string;
  author_name: string;
  role: UserRole;
  rating: number;
  category: string;
  region: Region;
  comment: string;
  created_at: string | Date;
}

@Injectable()
export class FeedbackService {
  constructor(private readonly db: DatabaseService) {}

  private mapRow(row: FeedbackRow): FeedbackEntryView {
    return {
      id: row.id,
      authorName: row.author_name,
      role: row.role,
      rating: Number(row.rating),
      category: row.category,
      region: row.region,
      comment: row.comment,
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : new Date(row.created_at).toISOString(),
    };
  }

  async getOverview(user: AuthUser): Promise<FeedbackOverview> {
    const [statsRes, myRes, recentRes] = await Promise.all([
      this.db.query<{ avg_rating: string | number | null; total_count: string | number }>(
        `SELECT ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS total_count
         FROM feedback`,
      ),
      this.db.query<FeedbackRow>(
        `SELECT f.id, p.name AS author_name, f.role, f.rating, f.category, f.region, f.comment, f.created_at
         FROM feedback f
         JOIN profiles p ON p.id = f.profile_id
         WHERE f.profile_id = $1
         ORDER BY f.created_at DESC`,
        [user.sub],
      ),
      this.db.query<FeedbackRow>(
        `SELECT f.id, p.name AS author_name, f.role, f.rating, f.category, f.region, f.comment, f.created_at
         FROM feedback f
         JOIN profiles p ON p.id = f.profile_id
         ORDER BY f.created_at DESC
         LIMIT 12`,
      ),
    ]);

    return {
      averageRating: Number(statsRes.rows[0]?.avg_rating ?? 0),
      totalCount: Number(statsRes.rows[0]?.total_count ?? 0),
      myFeedback: myRes.rows.map((r) => this.mapRow(r)),
      recentFeedback: recentRes.rows.map((r) => this.mapRow(r)),
    };
  }

  async submitFeedback(user: AuthUser, dto: CreateFeedbackDto): Promise<FeedbackOverview> {
    await this.db.query(
      `INSERT INTO feedback (profile_id, role, rating, category, region, comment)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [user.sub, user.role, dto.rating, dto.category, user.region, dto.comment.trim()],
    );
    return this.getOverview(user);
  }
}
