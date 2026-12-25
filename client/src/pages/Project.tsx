import type { Created, MyBuild, MyCombo, Project, ProjectBuilds } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Download, FileText, Heart, Layers, Link2, RotateCw } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import BuildList from '../components/BuildList';
import BuildPanel from '../components/BuildPanel';
import Discussion from '../components/Discussion';
import FitName from '../components/FitName';
import Menu from '../components/Menu';
import Pack, { flavourStyle, Level, Shelf } from '../components/Pack';
import { SafeBoundary } from '../components/SafeBoundary';
import { Avatar, ConfirmButton, OutLink, Pending, RichText } from '../components/ui';
import { api, assetsUrl, DEMO, fileUrl } from '../lib/api';
import { plural, timeAgo } from '../lib/format';
import { queries, queryClient } from '../lib/queries';
import { downloadDemoAssets, downloadReadme } from '../lib/readme';
import { useAction, useUser } from '../lib/session';
import { toast } from '../lib/toast';
import { canDraw3D } from '../lib/webgl';

const ProjectBag = lazy(() => import('../three/ProjectBag'));

/** The bag in the hero: flat until the 3D one is ready, and for browsers that can't draw it. */
function HeroBag({ project }: { project: Project }) {
  const [ready, setReady] = useState(false);
  const [flipped, setFlipped] = useState(false);
  return (
    <div className="hero-bag">
      <div className={ready ? 'hero-pack hero-pack-hidden' : 'hero-pack'}>
        <Pack project={project} shared />
      </div>
      {canDraw3D() && (
        <SafeBoundary>
          <Suspense>
            <ProjectBag
              project={{ ...project, steps: project.steps.length }}
              flipped={flipped}
              onReady={() => setReady(true)}
            />
          </Suspense>
        </SafeBoundary>
      )}
      {ready && (
        <button type="button" className="flip-button" onClick={() => setFlipped(!flipped)}>
          <RotateCw size={18} aria-hidden="true" />
          {flipped ? 'Show the front' : 'Read the back'}
        </button>
      )}
    </div>
  );
}

function Facts({ project, builds }: { project: Project; builds?: ProjectBuilds }) {
  const rows = [
    {
      name: 'Time to build',
      value: project.estimatedHours ? plural(project.estimatedHours, 'hour') : 'Up to you',
    },
    { name: 'Level', value: <Level name={project.level.name} /> },
    { name: 'Steps', value: project.steps.length },
    { name: 'Building it now', value: builds?.building ?? 0 },
    { name: 'Finished builds', value: builds?.finished.length ?? 0 },
    { name: 'Likes', value: project.likes },
  ];
  return (
    <section className="facts" aria-labelledby="facts-title">
      <h2 id="facts-title">Project facts</h2>
      <p className="facts-serving">Makes 1 full stack project</p>
      <dl>
        {rows.map(({ name, value }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="facts-ingredients">
        <strong>Ingredients:</strong>{' '}
        {project.techs.map((t, i) => (
          <span key={t.id}>
            {i > 0 && ', '}
            <Link to={`/explore?techs=${t.id}`}>{t.name}</Link>
          </span>
        ))}
        .
      </p>
    </section>
  );
}

function ComboMenu({ projectId }: { projectId: number }) {
  const user = useUser();
  const run = useAction();
  const query = queries.myCombos(projectId);
  const { data: combos } = useQuery({ ...query, enabled: Boolean(user) });
  const [name, setName] = useState('');

  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: query.queryKey }),
      queryClient.invalidateQueries({ queryKey: ['combos'] }),
    ]);
  const toggle = (combo: MyCombo) =>
    run(async () => {
      await api(`/combos/${combo.id}/projects/${projectId}`, { method: combo.has ? 'DELETE' : 'PUT' });
      await reload();
    });

  return (
    <Menu
      label="Add to a combo"
      className="button button-ghost"
      button={
        <>
          <Layers size={18} aria-hidden="true" />
          Add to combo
        </>
      }
    >
      <div className="combo-menu">
        {!user && (
          <p>
            <Link to={`/login?next=/projects/${projectId}`}>Sign in</Link> to collect projects in combos.
          </p>
        )}
        {combos?.map((c) => (
          <label key={c.id}>
            <input type="checkbox" checked={c.has} onChange={() => toggle(c)} />
            <span dir="auto">{c.name}</span>
          </label>
        ))}
        {user && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const { id } = await api<Created>('/combos', { method: 'POST', body: { name } });
                await api(`/combos/${id}/projects/${projectId}`, { method: 'PUT' });
                await reload();
                setName('');
                toast('Combo created');
              });
            }}
          >
            <input
              aria-label="Name of a new combo"
              placeholder="New combo"
              maxLength={40}
              dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button type="submit" className="button button-small" disabled={name.trim().length < 2}>
              Create
            </button>
          </form>
        )}
      </div>
    </Menu>
  );
}

function Pictures({ project }: { project: Project }) {
  if (!project.pictures.length) return null;
  return (
    <ul className="pictures">
      {project.pictures.map((p, i) => (
        <li key={p.id}>
          <a href={fileUrl(p.src)} target="_blank" rel="noreferrer">
            <img src={fileUrl(p.src)} alt={`${project.name}, screen ${i + 1}`} loading="lazy" />
          </a>
        </li>
      ))}
    </ul>
  );
}

async function share(name: string) {
  const url = window.location.href;
  try {
    if (navigator.share) await navigator.share({ title: name, url });
    else {
      await navigator.clipboard.writeText(url);
      toast('Link copied');
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    toast('The link could not be copied. Copy it from the address bar.', 'error');
  }
}

export function Component() {
  const { id = '' } = useParams();
  // A new key per project, so nothing on the page is carried over from the one before.
  return <ProjectPage key={id} id={id} />;
}

function ProjectPage({ id }: { id: string }) {
  const user = useUser();
  const run = useAction();
  const navigate = useNavigate();
  const query = queries.project(id);
  const { data: project, error, refetch } = useQuery(query);
  const builds = useQuery(queries.builds(id));
  const similar = useQuery(queries.similar(id));
  if (!project) return <Pending error={error} onRetry={refetch} />;

  const update = (change: Partial<Project>) =>
    queryClient.setQueryData(query.queryKey, (current) => current && { ...current, ...change });
  /** Shows the change at once, and takes it back if the server refuses. */
  const optimistic = (change: Partial<Project>, request: () => Promise<unknown>) =>
    run(async () => {
      update(change);
      try {
        await request();
      } catch (err) {
        update(project);
        throw err;
      }
    });
  const setBuild = (myBuild: MyBuild | null) => {
    update({ myBuild });
    builds.refetch();
    queryClient.invalidateQueries({ queryKey: ['shelf'] });
  };
  const start = () =>
    run(async () => {
      setBuild(await api<MyBuild>(`/projects/${id}/build`, { method: 'POST' }));
      toast('It is on your shelf now');
    });
  const tick = (step: number) => {
    const build = project.myBuild;
    if (!build) return;
    const done = build.doneSteps.includes(step);
    const doneSteps = done ? build.doneSteps.filter((s) => s !== step) : [...build.doneSteps, step];
    optimistic({ myBuild: { ...build, doneSteps } }, () =>
      api(`/projects/${id}/build/steps/${step}`, { method: done ? 'DELETE' : 'PUT' }),
    );
  };
  const like = () =>
    optimistic({ liked: !project.liked, likes: project.likes + (project.liked ? -1 : 1) }, () =>
      api(`/projects/${id}/like`, { method: project.liked ? 'DELETE' : 'PUT' }),
    );
  const save = () =>
    optimistic({ saved: !project.saved }, async () => {
      await api(`/projects/${id}/save`, { method: project.saved ? 'DELETE' : 'PUT' });
      await queryClient.invalidateQueries({ queryKey: ['shelf'] });
    });
  const remove = () =>
    run(async () => {
      await api(`/projects/${id}`, { method: 'DELETE' });
      queryClient.invalidateQueries();
      toast('Project removed');
      navigate('/shelf');
    });
  const building = project.myBuild?.status === 'building';

  return (
    <>
      <title>{`${project.name} | Full Snack`}</title>
      <div className="project-hero" style={flavourStyle(project.id)}>
        <div className="project-hero-text">
          <FitName>{project.name}</FitName>
          <p className="byline">
            <Avatar person={project.author} size={32} />
            <Link to={`/people/${project.author.username}`}>{project.author.username}</Link>
            <span>published {timeAgo(project.createdAt)}</span>
          </p>
          <div className="actions">
            {!project.myBuild && (
              <button type="button" className="button button-large" onClick={start}>
                Start building
              </button>
            )}
            <button type="button" className="button button-ghost" aria-pressed={project.liked} onClick={like}>
              <Heart size={18} aria-hidden="true" />
              {project.liked ? 'Liked' : 'Like'}
            </button>
            <button type="button" className="button button-ghost" aria-pressed={project.saved} onClick={save}>
              <Bookmark size={18} aria-hidden="true" />
              {project.saved ? 'Saved' : 'Save for later'}
            </button>
          </div>
        </div>
        <HeroBag project={project} />
      </div>

      <div className="page project">
        <div className="project-main">
          <BuildPanel project={project} onChange={setBuild} />
          {project.description ? (
            <RichText text={project.description} />
          ) : (
            <p className="muted">No description.</p>
          )}
          <Pictures project={project} />
          {project.steps.length > 0 && (
            <section className="section" aria-labelledby="steps-title">
              <h2 id="steps-title">Steps</h2>
              <ol className="steps">
                {project.steps.map((s) => (
                  <li key={s.id}>
                    {building ? (
                      <label dir="auto">
                        <input
                          type="checkbox"
                          checked={project.myBuild?.doneSteps.includes(s.id)}
                          onChange={() => tick(s.id)}
                        />
                        <span>{s.title}</span>
                      </label>
                    ) : (
                      <span dir="auto">{s.title}</span>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="section" aria-labelledby="builds-title">
            <h2 id="builds-title">How others built it</h2>
            {builds.data?.finished.length === 0 && (
              <p className="muted">No one has finished it yet. You could be the first.</p>
            )}
            {builds.data && <BuildList builds={builds.data.finished} projectId={project.id} />}
            {builds.data && builds.data.inProgress.length > 0 && (
              <>
                <h3>Building it right now</h3>
                <BuildList builds={builds.data.inProgress} projectId={project.id} />
              </>
            )}
          </section>
          <Discussion project={project} />
        </div>

        <aside className="project-side">
          <Facts project={project} builds={builds.data} />
          <div className="side-actions">
            {project.assetsName && (
              <a
                className="button button-ghost"
                href={assetsUrl(project.id)}
                onClick={(e) => {
                  if (!DEMO) return;
                  e.preventDefault();
                  downloadDemoAssets(project).catch((err: Error) => toast(err.message, 'error'));
                }}
              >
                <Download size={18} aria-hidden="true" />
                Download assets
              </a>
            )}
            <button type="button" className="button button-ghost" onClick={() => downloadReadme(project)}>
              <FileText size={18} aria-hidden="true" />
              README to start with
            </button>
            <ComboMenu projectId={project.id} />
            <button type="button" className="button button-ghost" onClick={() => share(project.name)}>
              <Link2 size={18} aria-hidden="true" />
              Share
            </button>
            {project.githubUrl && <OutLink href={project.githubUrl}>See the original code</OutLink>}
          </div>
          {user?.id === project.author.id && (
            <div className="side-actions">
              <Link className="button button-ghost" to={`/projects/${id}/edit`}>
                Edit project
              </Link>
              <ConfirmButton
                title="Remove this project?"
                detail="It will disappear from Full Snack, including from the shelves of people who are building it."
                confirmLabel="Remove project"
                onConfirm={remove}
              >
                Remove project
              </ConfirmButton>
            </div>
          )}
        </aside>
      </div>

      {similar.data && similar.data.length > 0 && (
        <section className="page">
          <div className="section-head">
            <h2>Similar taste</h2>
          </div>
          <Shelf projects={similar.data} />
        </section>
      )}
    </>
  );
}
