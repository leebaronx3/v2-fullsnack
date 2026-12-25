import {
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  Model,
  type ModelAttributeColumnOptions,
  type NonAttribute,
  DataTypes as T,
} from 'sequelize';
import type { BuildStatus } from '../../shared/api.ts';
import { db } from '../config/database.ts';

export { db };

const options = (tableName: string) => ({
  sequelize: db,
  tableName,
  modelName: tableName,
  timestamps: false,
});
const id = { type: T.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false };
const now = { type: T.DATE, allowNull: false, defaultValue: T.NOW };
const required = (type: ModelAttributeColumnOptions['type']) => ({ type, allowNull: false });
const ref = (model: string, extra: Partial<ModelAttributeColumnOptions> = {}) => ({
  type: T.INTEGER,
  allowNull: false,
  references: { model, key: 'id' },
  ...extra,
});

abstract class Lookup extends Model<InferAttributes<Lookup>, InferCreationAttributes<Lookup>> {
  declare id: CreationOptional<number>;
  declare name: string;
}
export class Gender extends Lookup {}
Gender.init({ id, name: required(T.STRING(10)) }, options('gender'));
export class Occupation extends Lookup {}
Occupation.init({ id, name: required(T.STRING(45)) }, options('occupations'));
export class DifficultyLevel extends Lookup {}
DifficultyLevel.init({ id, name: required(T.STRING(10)) }, options('difficulty_levels'));
export class Tech extends Lookup {}
Tech.init({ id, name: required(T.STRING(45)) }, options('required_techs'));

export class NotificationType extends Model<
  InferAttributes<NotificationType>,
  InferCreationAttributes<NotificationType>
> {
  declare id: number;
  declare name: string;
  declare text: string;
}
NotificationType.init(
  { id, name: required(T.STRING(45)), text: required(T.STRING(100)) },
  options('notifications_types'),
);

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  declare username: string;
  declare email: string;
  declare password: string;
  declare birthdate: CreationOptional<string | null>;
  declare gender_id: CreationOptional<number | null>;
  declare occupation_id: CreationOptional<number | null>;
  declare profile_img: CreationOptional<string | null>;
  declare is_active: CreationOptional<number>;
  declare bio: CreationOptional<string | null>;
  declare github_url: CreationOptional<string | null>;
  /** Goes up when the password changes, which ends every older session. */
  declare session_version: CreationOptional<number>;
  declare occupation?: NonAttribute<Occupation | null>;
}
User.init(
  {
    id,
    username: { ...required(T.STRING(20)), unique: 'username_UNIQUE' },
    email: { ...required(T.STRING(50)), unique: 'email_UNIQUE' },
    password: required(T.STRING(255)),
    birthdate: T.DATEONLY,
    gender_id: ref('gender', { allowNull: true }),
    occupation_id: ref('occupations', { allowNull: true }),
    profile_img: T.STRING(255),
    is_active: { ...required(T.TINYINT), defaultValue: 1 },
    bio: T.STRING(300),
    github_url: T.STRING(255),
    session_version: { ...required(T.INTEGER), defaultValue: 0 },
  },
  options('users'),
);

export class Project extends Model<InferAttributes<Project>, InferCreationAttributes<Project>> {
  declare id: CreationOptional<number>;
  declare user_id: number;
  declare name: string;
  declare difficulty_level_id: number;
  declare description: CreationOptional<string | null>;
  declare assets_src: CreationOptional<string | null>;
  declare github_url: CreationOptional<string | null>;
  declare estimated_hours: CreationOptional<number | null>;
  declare timestamp: CreationOptional<Date>;
  declare is_visible: CreationOptional<number>;
  declare user?: NonAttribute<User>;
  declare level?: NonAttribute<DifficultyLevel>;
  declare techs?: NonAttribute<Tech[]>;
  declare pictures?: NonAttribute<ProjectPicture[]>;
}
Project.init(
  {
    id,
    user_id: ref('users'),
    name: required(T.STRING(30)),
    difficulty_level_id: ref('difficulty_levels'),
    description: T.STRING(2000),
    assets_src: T.STRING(255),
    github_url: T.STRING(255),
    estimated_hours: T.INTEGER,
    timestamp: now,
    is_visible: { ...required(T.TINYINT), defaultValue: 1 },
  },
  options('projects'),
);

export class ProjectPicture extends Model<
  InferAttributes<ProjectPicture>,
  InferCreationAttributes<ProjectPicture>
> {
  declare id: CreationOptional<number>;
  declare project_id: number;
  declare pic_src: string;
}
ProjectPicture.init(
  { id, project_id: ref('projects'), pic_src: required(T.STRING(255)) },
  options('projects_pictures'),
);

export class ProjectTech extends Model<InferAttributes<ProjectTech>, InferCreationAttributes<ProjectTech>> {
  declare tech_id: number;
  declare project_id: number;
}
ProjectTech.init(
  {
    tech_id: ref('required_techs', { primaryKey: true }),
    project_id: ref('projects', { primaryKey: true }),
  },
  options('project_tech'),
);

export class ProjectStep extends Model<InferAttributes<ProjectStep>, InferCreationAttributes<ProjectStep>> {
  declare id: CreationOptional<number>;
  declare project_id: number;
  declare position: number;
  declare title: string;
}
ProjectStep.init(
  { id, project_id: ref('projects'), position: required(T.INTEGER), title: required(T.STRING(120)) },
  options('project_steps'),
);

export class Like extends Model<InferAttributes<Like>, InferCreationAttributes<Like>> {
  declare user_id: number;
  declare liked_project_id: number;
}
Like.init(
  {
    user_id: ref('users', { primaryKey: true }),
    liked_project_id: ref('projects', { primaryKey: true }),
  },
  options('users_liked_projects'),
);

export class Save extends Model<InferAttributes<Save>, InferCreationAttributes<Save>> {
  declare user_id: number;
  declare project_id: number;
  declare timestamp: CreationOptional<Date>;
}
Save.init(
  {
    user_id: ref('users', { primaryKey: true }),
    project_id: ref('projects', { primaryKey: true }),
    timestamp: now,
  },
  options('users_saved_projects'),
);

/** One person making their own version of a project. */
export class Build extends Model<InferAttributes<Build>, InferCreationAttributes<Build>> {
  declare id: CreationOptional<number>;
  declare user_id: number;
  declare project_id: number;
  declare status: CreationOptional<BuildStatus>;
  declare repo_url: CreationOptional<string | null>;
  declare demo_url: CreationOptional<string | null>;
  declare note: CreationOptional<string | null>;
  declare started_at: CreationOptional<Date>;
  declare finished_at: CreationOptional<Date | null>;
  declare user?: NonAttribute<User>;
  declare project?: NonAttribute<Project>;
  declare doneSteps?: NonAttribute<BuildStep[]>;
  declare updates?: NonAttribute<BuildUpdate[]>;
}
Build.init(
  {
    id,
    user_id: ref('users', { unique: 'one_build_per_user' }),
    project_id: ref('projects', { unique: 'one_build_per_user' }),
    status: { ...required(T.STRING(10)), defaultValue: 'building' },
    repo_url: T.STRING(255),
    demo_url: T.STRING(255),
    note: T.STRING(300),
    started_at: now,
    finished_at: T.DATE,
  },
  options('builds'),
);

export class BuildStep extends Model<InferAttributes<BuildStep>, InferCreationAttributes<BuildStep>> {
  declare build_id: number;
  declare step_id: number;
  /** Null for steps ticked before this was recorded. */
  declare done_at: CreationOptional<Date | null>;
}
BuildStep.init(
  {
    build_id: ref('builds', { primaryKey: true }),
    step_id: ref('project_steps', { primaryKey: true }),
    done_at: { type: T.DATE, defaultValue: T.NOW },
  },
  options('build_steps'),
);

/** An entry in the public journal of a build. */
export class BuildUpdate extends Model<InferAttributes<BuildUpdate>, InferCreationAttributes<BuildUpdate>> {
  declare id: CreationOptional<number>;
  declare build_id: number;
  declare text: string;
  declare timestamp: CreationOptional<Date>;
}
BuildUpdate.init(
  { id, build_id: ref('builds'), text: required(T.STRING(1000)), timestamp: now },
  options('build_updates'),
);

export class BuildCheer extends Model<InferAttributes<BuildCheer>, InferCreationAttributes<BuildCheer>> {
  declare build_id: number;
  declare user_id: number;
}
BuildCheer.init(
  { build_id: ref('builds', { primaryKey: true }), user_id: ref('users', { primaryKey: true }) },
  options('build_cheers'),
);

/** A list of projects meant to be built in order. */
export class Combo extends Model<InferAttributes<Combo>, InferCreationAttributes<Combo>> {
  declare id: CreationOptional<number>;
  declare user_id: number;
  declare name: string;
  declare description: CreationOptional<string | null>;
  declare timestamp: CreationOptional<Date>;
  declare user?: NonAttribute<User>;
  declare items?: NonAttribute<ComboItem[]>;
}
Combo.init(
  {
    id,
    user_id: ref('users'),
    name: required(T.STRING(40)),
    description: T.STRING(300),
    timestamp: now,
  },
  options('combos'),
);

export class ComboItem extends Model<InferAttributes<ComboItem>, InferCreationAttributes<ComboItem>> {
  declare combo_id: number;
  declare project_id: number;
  declare position: number;
}
ComboItem.init(
  {
    combo_id: ref('combos', { primaryKey: true }),
    project_id: ref('projects', { primaryKey: true }),
    position: required(T.INTEGER),
  },
  options('combo_items'),
);

export class Thread extends Model<InferAttributes<Thread>, InferCreationAttributes<Thread>> {
  declare id: CreationOptional<number>;
  declare project_id: number;
  declare user_id: number;
  declare timestamp: CreationOptional<Date>;
  declare topic: string;
  declare body: CreationOptional<string | null>;
  declare user?: NonAttribute<User>;
  declare project?: NonAttribute<Project>;
  declare comments?: NonAttribute<Comment[]>;
}
Thread.init(
  {
    id,
    project_id: ref('projects'),
    user_id: ref('users'),
    timestamp: now,
    topic: required(T.STRING(75)),
    body: T.STRING(1000),
  },
  options('threads'),
);

export class Comment extends Model<InferAttributes<Comment>, InferCreationAttributes<Comment>> {
  declare id: CreationOptional<number>;
  declare user_id: number;
  declare thread_id: number;
  declare text: string;
  declare timestamp: CreationOptional<Date>;
  declare user?: NonAttribute<User>;
}
Comment.init(
  { id, user_id: ref('users'), thread_id: ref('threads'), text: required(T.STRING(2000)), timestamp: now },
  options('comments'),
);

export class Notification extends Model<
  InferAttributes<Notification>,
  InferCreationAttributes<Notification>
> {
  declare id: CreationOptional<number>;
  declare type_id: number;
  declare acted_user_id: number;
  declare notified_user_id: number;
  declare project_id: number;
  declare is_read: CreationOptional<number>;
  declare timestamp: CreationOptional<Date>;
  declare type?: NonAttribute<NotificationType>;
  declare actor?: NonAttribute<User>;
  declare project?: NonAttribute<Project>;
}
Notification.init(
  {
    id,
    type_id: ref('notifications_types'),
    acted_user_id: ref('users'),
    notified_user_id: ref('users'),
    project_id: ref('projects'),
    is_read: { ...required(T.TINYINT), defaultValue: 0 },
    timestamp: now,
  },
  options('notifications'),
);

User.belongsTo(Occupation, { as: 'occupation', foreignKey: 'occupation_id' });

Project.belongsTo(User, { as: 'user', foreignKey: 'user_id' });
Project.belongsTo(DifficultyLevel, { as: 'level', foreignKey: 'difficulty_level_id' });
Project.hasMany(ProjectPicture, { as: 'pictures', foreignKey: 'project_id' });
Project.belongsToMany(Tech, {
  as: 'techs',
  through: ProjectTech,
  foreignKey: 'project_id',
  otherKey: 'tech_id',
});

Build.belongsTo(User, { as: 'user', foreignKey: 'user_id' });
Build.belongsTo(Project, { as: 'project', foreignKey: 'project_id' });
Build.hasMany(BuildStep, { as: 'doneSteps', foreignKey: 'build_id' });
Build.hasMany(BuildUpdate, { as: 'updates', foreignKey: 'build_id' });

Combo.belongsTo(User, { as: 'user', foreignKey: 'user_id' });
Combo.hasMany(ComboItem, { as: 'items', foreignKey: 'combo_id' });

Thread.belongsTo(User, { as: 'user', foreignKey: 'user_id' });
Thread.belongsTo(Project, { as: 'project', foreignKey: 'project_id' });
Thread.hasMany(Comment, { as: 'comments', foreignKey: 'thread_id' });
Comment.belongsTo(User, { as: 'user', foreignKey: 'user_id' });

Notification.belongsTo(NotificationType, { as: 'type', foreignKey: 'type_id' });
Notification.belongsTo(User, { as: 'actor', foreignKey: 'acted_user_id' });
Notification.belongsTo(Project, { as: 'project', foreignKey: 'project_id' });
