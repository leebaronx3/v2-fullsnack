import {
  col,
  fn,
  type Includeable,
  type Model,
  type ModelStatic,
  type NonAttribute,
  Op,
  type WhereOptions,
} from 'sequelize';
import type { MyBuild, Person, ProjectCard } from '../../shared/api.ts';
import {
  Build,
  BuildStep,
  DifficultyLevel,
  Like,
  Project,
  ProjectPicture,
  ProjectStep,
  Save,
  Tech,
  User,
} from '../models/index.ts';

const PERSON = ['id', 'username', 'profile_img'];

/** A new object each time: Sequelize writes to it, so sharing one between two joins breaks the query. */
export const withPerson = (as: 'user' | 'actor' = 'user'): Includeable => ({
  model: User,
  as,
  attributes: PERSON,
});

/** For a relation that the query always includes. Fails loudly if someone removes it from the query. */
export function loaded<T>(relation: NonAttribute<T> | null | undefined): T {
  if (relation === undefined || relation === null) throw new Error('This relation was not loaded');
  return relation;
}

export const iso = (date: Date) => new Date(date).toISOString();
export const isoOrNull = (date: Date | null | undefined) => (date ? iso(date) : null);

export const person = (user: User): Person => ({
  id: user.id,
  username: user.username,
  avatar: user.profile_img ?? null,
});

interface Total {
  key: number;
  total: number | string;
}

/** How many rows there are for each id in a column. */
export async function countBy<M extends Model>(
  model: ModelStatic<M>,
  column: string,
  ids: number[],
): Promise<Map<number, number>> {
  const rows = (await model.findAll({
    attributes: [
      [col(column), 'key'],
      [fn('COUNT', col(column)), 'total'],
    ],
    where: { [column]: ids } as WhereOptions,
    group: [column],
    raw: true,
  })) as unknown as Total[];
  return new Map(rows.map((r) => [r.key, Number(r.total)]));
}

/** Loads projects as cards, in the order of the given ids. */
export async function cards(ids: number[], viewer: User | undefined): Promise<ProjectCard[]> {
  if (!ids.length) return [];
  const [rows, likes, builds, steps, liked, saved] = await Promise.all([
    Project.findAll({
      where: { id: { [Op.in]: ids } },
      include: [
        { model: ProjectPicture, as: 'pictures', attributes: ['id', 'pic_src'] },
        { model: Tech, as: 'techs', attributes: ['id', 'name'], through: { attributes: [] } },
        { model: DifficultyLevel, as: 'level', attributes: ['id', 'name'] },
        withPerson(),
      ],
      order: [['pictures', 'id', 'ASC']],
    }),
    countBy(Like, 'liked_project_id', ids),
    countBy(Build, 'project_id', ids),
    countBy(ProjectStep, 'project_id', ids),
    viewer ? Like.findAll({ where: { user_id: viewer.id, liked_project_id: ids } }) : [],
    viewer ? Save.findAll({ where: { user_id: viewer.id, project_id: ids } }) : [],
  ]);
  const likedIds = new Set(liked.map((l) => l.liked_project_id));
  const savedIds = new Set(saved.map((s) => s.project_id));
  const byId = new Map(
    rows.map((p): [number, ProjectCard] => [
      p.id,
      {
        id: p.id,
        name: p.name,
        level: { id: loaded(p.level).id, name: loaded(p.level).name },
        techs: loaded(p.techs).map((t) => ({ id: t.id, name: t.name })),
        cover: loaded(p.pictures)[0]?.pic_src ?? null,
        hasAssets: Boolean(p.assets_src),
        estimatedHours: p.estimated_hours ?? null,
        createdAt: iso(p.timestamp),
        author: person(loaded(p.user)),
        likes: likes.get(p.id) ?? 0,
        builds: builds.get(p.id) ?? 0,
        steps: steps.get(p.id) ?? 0,
        liked: likedIds.has(p.id),
        saved: savedIds.has(p.id),
      },
    ]),
  );
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Which of these projects can still be seen. */
export async function visibleIds(ids: number[]): Promise<Set<number>> {
  const rows = await Project.findAll({ attributes: ['id'], where: { id: ids, is_visible: 1 } });
  return new Set(rows.map((p) => p.id));
}

export async function myBuildOf(userId: number, projectId: number): Promise<MyBuild | null> {
  const build = await Build.findOne({
    where: { user_id: userId, project_id: projectId },
    include: [{ model: BuildStep, as: 'doneSteps' }],
  });
  return (
    build && {
      id: build.id,
      status: build.status,
      repoUrl: build.repo_url ?? null,
      demoUrl: build.demo_url ?? null,
      note: build.note ?? null,
      startedAt: iso(build.started_at),
      finishedAt: isoOrNull(build.finished_at),
      doneSteps: loaded(build.doneSteps).map((s) => s.step_id),
    }
  );
}
