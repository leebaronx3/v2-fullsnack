const { DataTypes: T } = require('sequelize');
const db = require('../config/database');

const define = (table, fields, options = {}) =>
    db.define(table, fields, { tableName: table, timestamps: false, ...options });

const id = () => ({ type: T.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false });
const ref = (model, extra = {}) => ({
    type: T.INTEGER, allowNull: false, references: { model, key: 'id' }, ...extra
});

// Lookup tables
const Gender = define('gender', { id: id(), name: { type: T.STRING(10), allowNull: false } });
const Occupation = define('occupations', { id: id(), name: { type: T.STRING(45), allowNull: false } });
const DifficultyLevel = define('difficulty_levels', { id: id(), name: { type: T.STRING(10), allowNull: false } });
const Tech = define('required_techs', { id: id(), name: { type: T.STRING(45), allowNull: false } });
const NotificationType = define('notifications_types', {
    id: id(),
    name: { type: T.STRING(45), allowNull: false },
    text: { type: T.STRING(100), allowNull: false }
});

const User = define('users', {
    id: id(),
    username: { type: T.STRING(20), allowNull: false, unique: 'username_UNIQUE' },
    email: { type: T.STRING(50), allowNull: false, unique: 'email_UNIQUE' },
    password: { type: T.STRING(255), allowNull: false },
    birthdate: { type: T.DATEONLY },
    gender_id: ref('gender', { allowNull: true }),
    occupation_id: ref('occupations', { allowNull: true }),
    profile_img: { type: T.STRING(255) },
    is_active: { type: T.TINYINT, allowNull: false, defaultValue: 1 },
    bio: { type: T.STRING(300) },
    github_url: { type: T.STRING(255) },
    // Bumped on password change and on "log out everywhere", which invalidates older sessions.
    session_version: { type: T.INTEGER, allowNull: false, defaultValue: 0 }
});

const Project = define('projects', {
    id: id(),
    user_id: ref('users'),
    name: { type: T.STRING(30), allowNull: false },
    difficulty_level_id: ref('difficulty_levels'),
    description: { type: T.STRING(2000) },
    assets_src: { type: T.STRING(255) },
    github_url: { type: T.STRING(255) },
    estimated_hours: { type: T.INTEGER },
    timestamp: { type: T.DATE, allowNull: false, defaultValue: T.NOW },
    is_visible: { type: T.TINYINT, allowNull: false, defaultValue: 1 }
});
const ProjectPicture = define('projects_pictures', {
    id: id(), project_id: ref('projects'), pic_src: { type: T.STRING(255), allowNull: false }
});
const ProjectTech = define('project_tech', {
    tech_id: ref('required_techs', { primaryKey: true }),
    project_id: ref('projects', { primaryKey: true })
});
const ProjectStep = define('project_steps', {
    id: id(),
    project_id: ref('projects'),
    position: { type: T.INTEGER, allowNull: false },
    title: { type: T.STRING(120), allowNull: false }
});

const Like = define('users_liked_projects', {
    user_id: ref('users', { primaryKey: true }),
    liked_project_id: ref('projects', { primaryKey: true })
});
const Save = define('users_saved_projects', {
    user_id: ref('users', { primaryKey: true }),
    project_id: ref('projects', { primaryKey: true }),
    timestamp: { type: T.DATE, allowNull: false, defaultValue: T.NOW }
});

// A build is one person making their own version of a project.
const Build = define('builds', {
    id: id(),
    user_id: ref('users', { unique: 'one_build_per_user' }),
    project_id: ref('projects', { unique: 'one_build_per_user' }),
    status: { type: T.STRING(10), allowNull: false, defaultValue: 'building' }, // building | done
    repo_url: { type: T.STRING(255) },
    demo_url: { type: T.STRING(255) },
    note: { type: T.STRING(300) },
    started_at: { type: T.DATE, allowNull: false, defaultValue: T.NOW },
    finished_at: { type: T.DATE }
});
const BuildStep = define('build_steps', {
    build_id: ref('builds', { primaryKey: true }),
    step_id: ref('project_steps', { primaryKey: true }),
    done_at: { type: T.DATE, defaultValue: T.NOW }
});
// A note in the public journal of a build.
const BuildUpdate = define('build_updates', {
    id: id(),
    build_id: ref('builds'),
    text: { type: T.STRING(1000), allowNull: false },
    timestamp: { type: T.DATE, allowNull: false, defaultValue: T.NOW }
});
const BuildCheer = define('build_cheers', {
    build_id: ref('builds', { primaryKey: true }),
    user_id: ref('users', { primaryKey: true })
});

// A combo is a list of projects meant to be built in order.
const Combo = define('combos', {
    id: id(),
    user_id: ref('users'),
    name: { type: T.STRING(40), allowNull: false },
    description: { type: T.STRING(300) },
    timestamp: { type: T.DATE, allowNull: false, defaultValue: T.NOW }
});
const ComboItem = define('combo_items', {
    combo_id: ref('combos', { primaryKey: true }),
    project_id: ref('projects', { primaryKey: true }),
    position: { type: T.INTEGER, allowNull: false }
});

const Thread = define('threads', {
    id: id(),
    project_id: ref('projects'),
    user_id: ref('users'),
    timestamp: { type: T.DATE, allowNull: false, defaultValue: T.NOW },
    topic: { type: T.STRING(75), allowNull: false },
    body: { type: T.STRING(1000) }
});
const Comment = define('comments', {
    id: id(),
    user_id: ref('users'),
    thread_id: ref('threads'),
    text: { type: T.STRING(2000), allowNull: false },
    timestamp: { type: T.DATE, allowNull: false, defaultValue: T.NOW }
});
const Notification = define('notifications', {
    id: id(),
    type_id: ref('notifications_types'),
    acted_user_id: ref('users'),
    notified_user_id: ref('users'),
    project_id: ref('projects'),
    is_read: { type: T.TINYINT, allowNull: false, defaultValue: 0 },
    timestamp: { type: T.DATE, allowNull: false, defaultValue: T.NOW }
});

User.belongsTo(Gender, { as: 'gender', foreignKey: 'gender_id' });
User.belongsTo(Occupation, { as: 'occupation', foreignKey: 'occupation_id' });

Project.belongsTo(User, { as: 'user', foreignKey: 'user_id' });
Project.belongsTo(DifficultyLevel, { as: 'level', foreignKey: 'difficulty_level_id' });
Project.hasMany(ProjectPicture, { as: 'pictures', foreignKey: 'project_id' });
Project.hasMany(ProjectStep, { as: 'steps', foreignKey: 'project_id' });
Project.belongsToMany(Tech, { as: 'techs', through: ProjectTech, foreignKey: 'project_id', otherKey: 'tech_id' });
Tech.belongsToMany(Project, { as: 'projects', through: ProjectTech, foreignKey: 'tech_id', otherKey: 'project_id' });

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
Comment.belongsTo(Thread, { as: 'thread', foreignKey: 'thread_id' });

Notification.belongsTo(NotificationType, { as: 'type', foreignKey: 'type_id' });
Notification.belongsTo(User, { as: 'actor', foreignKey: 'acted_user_id' });
Notification.belongsTo(Project, { as: 'project', foreignKey: 'project_id' });

module.exports = {
    db, Gender, Occupation, DifficultyLevel, Tech, NotificationType, User, Project, ProjectPicture,
    ProjectTech, ProjectStep, Like, Save, Build, BuildStep,
    BuildUpdate, BuildCheer, Combo, ComboItem, Thread, Comment, Notification
};
