// Fills an empty local database with made-up people and projects to look around with.
import '../config/env.ts';

import bcrypt from 'bcryptjs';
import {
  at,
  CHEERS,
  COMBOS,
  CURRENT_BUILD,
  FINISHED_BUILDS,
  finishedHoursAgo,
  journalUpdates,
  likesProject,
  PASSWORD,
  PROJECTS,
  projectAge,
  SAVED,
  THREAD,
  USERS,
} from '../../shared/demoData.ts';
import { NOTIFICATION_TYPES } from '../../shared/rules.ts';
import { migrate } from '../lib/migrate.ts';
import * as m from '../models/index.ts';

async function seed() {
  await migrate();
  if (await m.User.count()) {
    console.log('The database already has users, so nothing was added.');
    return;
  }
  const hash = await bcrypt.hash(PASSWORD, 10);
  const users = await m.User.bulkCreate(
    USERS.map(([username, bio], i) => ({
      username,
      bio,
      email: `${username}@example.com`,
      password: hash,
      occupation_id: i + 1,
    })),
  );
  const idsByName = (rows: { id: number; name: string }[]) => {
    const ids = new Map(rows.map((r) => [r.name, r.id]));
    return (name: string) => {
      const id = ids.get(name);
      if (!id) throw new Error(`There is no ${name}`);
      return id;
    };
  };
  const levelId = idsByName(await m.DifficultyLevel.findAll());
  const techId = idsByName(await m.Tech.findAll());
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600 * 1000);

  const projects: m.Project[] = [];
  for (const [i, [name, owner, level, hours, uses, description, steps]] of PROJECTS.entries()) {
    const project = await m.Project.create({
      name,
      description,
      user_id: at(users, owner).id,
      difficulty_level_id: levelId(level),
      estimated_hours: hours,
      timestamp: hoursAgo(projectAge(i)),
    });
    await m.ProjectTech.bulkCreate(uses.map((t) => ({ project_id: project.id, tech_id: techId(t) })));
    await m.ProjectStep.bulkCreate(
      steps.map((title, position) => ({ project_id: project.id, title, position })),
    );
    projects.push(project);
    const fans = users.filter((_, n) => likesProject(i, n));
    await m.Like.bulkCreate(fans.map((u) => ({ user_id: u.id, liked_project_id: project.id })));
  }

  const userId = (i: number) => at(users, i).id;
  const projectId = (i: number) => at(projects, i).id;

  const doneBuilds = await m.Build.bulkCreate(
    FINISHED_BUILDS.map((b) => ({
      user_id: userId(b.user),
      project_id: projectId(b.project),
      status: 'done' as const,
      note: b.note,
      repo_url: `https://example.com/${at(users, b.user).username}/${b.repo}`,
      started_at: hoursAgo(200),
      finished_at: hoursAgo(finishedHoursAgo(b.project)),
    })),
  );
  const finished = at(doneBuilds, 0);
  const current = await m.Build.create({
    user_id: userId(CURRENT_BUILD.user),
    project_id: projectId(CURRENT_BUILD.project),
    started_at: hoursAgo(CURRENT_BUILD.startedHoursAgo),
  });
  const steps = await m.ProjectStep.findAll({
    where: { project_id: current.project_id },
    order: ['position'],
    limit: CURRENT_BUILD.stepsDone,
  });
  await m.BuildStep.bulkCreate(steps.map((s) => ({ build_id: current.id, step_id: s.id })));
  const builds = { finished, current };
  await m.BuildUpdate.bulkCreate(
    journalUpdates().map((u) => ({
      build_id: builds[u.build].id,
      timestamp: hoursAgo(u.hoursAgo),
      text: u.text,
    })),
  );
  await m.BuildCheer.bulkCreate([
    ...CHEERS.finished.map((i) => ({ build_id: finished.id, user_id: userId(i) })),
    ...CHEERS.current.map((i) => ({ build_id: current.id, user_id: userId(i) })),
  ]);

  for (const { name, description, owner, projects: items } of COMBOS) {
    const combo = await m.Combo.create({ name, description, user_id: userId(owner) });
    await m.ComboItem.bulkCreate(
      items.map((i, position) => ({ combo_id: combo.id, project_id: projectId(i), position })),
    );
  }
  await m.Save.bulkCreate(SAVED.map((i) => ({ user_id: userId(0), project_id: projectId(i) })));

  const thread = await m.Thread.create({
    project_id: projectId(THREAD.project),
    user_id: userId(THREAD.user),
    timestamp: hoursAgo(THREAD.hoursAgo),
    topic: THREAD.topic,
    body: THREAD.body,
  });
  await m.Comment.bulkCreate(
    THREAD.comments.map((c) => ({
      thread_id: thread.id,
      user_id: userId(c.user),
      timestamp: hoursAgo(c.hoursAgo),
      text: c.text,
    })),
  );
  const about = { acted_user_id: userId(2), notified_user_id: userId(0), project_id: projectId(0) };
  await m.Notification.bulkCreate([
    { ...about, type_id: NOTIFICATION_TYPES.thread.id, timestamp: hoursAgo(THREAD.hoursAgo) },
    { ...about, type_id: NOTIFICATION_TYPES.buildFinished.id, timestamp: hoursAgo(finishedHoursAgo(0)) },
  ]);
  console.log(
    `Added ${users.length} people and ${projects.length} projects. Sign in as ${at(users, 0).username} with the password ${PASSWORD}`,
  );
}

try {
  await seed();
} finally {
  await m.db.close();
}
