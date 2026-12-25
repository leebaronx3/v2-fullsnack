import type { Created, Lookups, Project } from '@shared/api';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import Pack from '../components/Pack';
import { Chip, Field, Pending, TextArea } from '../components/ui';
import { ApiError, api, fileUrl } from '../lib/api';
import { useObjectUrls } from '../lib/objectUrls';
import { queries, queryClient } from '../lib/queries';
import { useUser } from '../lib/session';
import { toast } from '../lib/toast';
import type { Draft } from './Mix';

const MAX_STEPS = 20;
const MAX_PICTURES = 10;

interface Step {
  key: number;
  id: number | null;
  title: string;
  focus?: boolean;
}
let nextKey = 0;
const makeStep = (title = '', id: number | null = null, focus = false): Step => ({
  key: ++nextKey,
  id,
  title,
  focus,
});

interface Form {
  name: string;
  description: string;
  githubUrl: string;
  levelId: number | null;
  estimatedHours: string;
  techIds: number[];
  steps: Step[];
  oldPictures: Project['pictures'];
  removePictures: number[];
  newPictures: File[];
  assets: File | null;
  oldAssets: string | null;
  removeAssets: boolean;
}

const blank = (draft: Partial<Draft>): Form => ({
  name: draft.name ?? '',
  description: draft.description ?? '',
  githubUrl: '',
  levelId: null,
  estimatedHours: '',
  techIds: [],
  steps: [makeStep(), makeStep(), makeStep()],
  oldPictures: [],
  removePictures: [],
  newPictures: [],
  assets: null,
  oldAssets: null,
  removeAssets: false,
});
const fromProject = (p: Project): Form => ({
  ...blank({ name: p.name, description: p.description ?? '' }),
  githubUrl: p.githubUrl ?? '',
  levelId: p.level.id,
  estimatedHours: String(p.estimatedHours ?? ''),
  techIds: p.techs.map((t) => t.id),
  steps: p.steps.length ? p.steps.map((s) => makeStep(s.title, s.id)) : [makeStep()],
  oldPictures: p.pictures,
  oldAssets: p.assetsName,
});

function toFormData(form: Form): FormData {
  const body = new FormData();
  body.append('name', form.name);
  body.append('description', form.description);
  body.append('githubUrl', form.githubUrl);
  body.append('estimatedHours', form.estimatedHours);
  body.append('levelId', String(form.levelId ?? ''));
  body.append('techIds', JSON.stringify(form.techIds));
  body.append('steps', JSON.stringify(form.steps.map(({ id, title }) => ({ id, title }))));
  body.append('removePictures', JSON.stringify(form.removePictures));
  body.append('removeAssets', String(form.removeAssets));
  for (const file of form.newPictures) body.append('pictures', file);
  if (form.assets) body.append('assets', form.assets);
  return body;
}

function Steps({
  steps,
  onChange,
  error,
}: {
  steps: Step[];
  onChange: (steps: Step[]) => void;
  error?: string;
}) {
  const move = (from: number, by: number) => {
    const next = [...steps];
    const [moved] = next.splice(from, 1);
    if (moved) next.splice(from + by, 0, moved);
    onChange(next);
  };
  return (
    <fieldset className="field">
      <legend>Steps</legend>
      <p className="hint">
        Break the work into pieces that each give something to look at. Builders tick them off as they go.
      </p>
      <ol className="step-editor">
        {steps.map((s, i) => (
          <li key={s.key}>
            <input
              aria-label={`Step ${i + 1}`}
              value={s.title}
              maxLength={120}
              dir="auto"
              // biome-ignore lint/a11y/noAutofocus: only a step that was just added, so typing can go on
              autoFocus={s.focus}
              onChange={(e) =>
                onChange(steps.map((x) => (x.key === s.key ? { ...x, title: e.target.value } : x)))
              }
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (steps.length < MAX_STEPS) onChange(steps.toSpliced(i + 1, 0, makeStep('', null, true)));
              }}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Move step ${i + 1} up`}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Move step ${i + 1} down`}
              disabled={i === steps.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Delete step ${i + 1}`}
              onClick={() => onChange(steps.filter((x) => x.key !== s.key))}
            >
              <X size={18} />
            </button>
          </li>
        ))}
      </ol>
      {steps.length < MAX_STEPS && (
        <button
          type="button"
          className="button button-small button-ghost"
          onClick={() => onChange([...steps, makeStep('', null, true)])}
        >
          Add a step
        </button>
      )}
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}

function Editor({ initial, id, lookups }: { initial: Form; id?: string; lookups: Lookups }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const previews = useObjectUrls(form.newPictures);

  const set = (changes: Partial<Form>) => {
    setForm((f) => ({ ...f, ...changes }));
    // A problem goes away once its field is touched. The next save checks again.
    const touched = Object.keys(changes).map((k) => (k.endsWith('Pictures') ? 'pictures' : k));
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => !touched.includes(k))));
  };
  const text = (name: 'name' | 'description' | 'githubUrl' | 'estimatedHours') => ({
    name,
    value: form[name],
    error: errors[name],
    onChange: (e: { target: { value: string } }) => set({ [name]: e.target.value }),
  });

  const kept = form.oldPictures.filter((p) => !form.removePictures.includes(p.id));
  const pictureCount = kept.length + form.newPictures.length;
  const assetsName = form.assets?.name ?? (form.removeAssets ? null : form.oldAssets);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const path = id ? `/projects/${id}` : '/projects';
      const saved = await api<Created>(path, { method: id ? 'PUT' : 'POST', body: toFormData(form) });
      await queryClient.invalidateQueries();
      toast(id ? 'Changes saved' : 'Project published');
      navigate(`/projects/${saved.id}`);
    } catch (err) {
      setErrors(err instanceof ApiError ? err.fields : {});
      toast(err instanceof Error ? err.message : 'Something went wrong', 'error');
      setBusy(false);
      requestAnimationFrame(() =>
        document.querySelector('.project-form .error')?.scrollIntoView({ block: 'center' }),
      );
    }
  };

  return (
    <form className="project-form" onSubmit={submit} noValidate>
      <div>
        <Field label="Name" maxLength={30} dir="auto" {...text('name')} />
        <TextArea
          label="Description"
          hint="What does it do, and what makes it interesting to build?"
          rows={7}
          maxLength={2000}
          {...text('description')}
        />
        <fieldset className="field">
          <legend>Level</legend>
          {lookups.levels.map((l) => (
            <Chip
              key={l.id}
              type="radio"
              name="level"
              checked={form.levelId === l.id}
              onChange={() => set({ levelId: l.id })}
            >
              {l.name}
            </Chip>
          ))}
          {errors.levelId && <p className="error">{errors.levelId}</p>}
        </fieldset>
        <Field
          label="Hours to build"
          hint="A rough guess is fine."
          type="number"
          min="1"
          max="1000"
          inputMode="numeric"
          {...text('estimatedHours')}
        />
        <fieldset className="field">
          <legend>Technologies</legend>
          {lookups.techs.map((t) => (
            <Chip
              key={t.id}
              checked={form.techIds.includes(t.id)}
              onChange={(e) =>
                set({
                  techIds: e.target.checked
                    ? [...form.techIds, t.id]
                    : form.techIds.filter((x) => x !== t.id),
                })
              }
            >
              {t.name}
            </Chip>
          ))}
          {errors.techIds && <p className="error">{errors.techIds}</p>}
        </fieldset>
        <Steps steps={form.steps} error={errors.steps} onChange={(steps) => set({ steps })} />

        <fieldset className="field">
          <legend>Pictures</legend>
          <p className="hint">Up to {MAX_PICTURES}. The first one shows through the window of the bag.</p>
          {pictureCount > 0 && (
            <ul className="picture-editor">
              {kept.map((p) => (
                <li key={p.id}>
                  <img src={fileUrl(p.src)} alt="" />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Remove picture"
                    onClick={() => set({ removePictures: [...form.removePictures, p.id] })}
                  >
                    <X size={18} />
                  </button>
                </li>
              ))}
              {previews.map((src, i) => (
                <li key={src}>
                  <img src={src} alt="" />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Remove picture"
                    onClick={() => set({ newPictures: form.newPictures.toSpliced(i, 1) })}
                  >
                    <X size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {pictureCount < MAX_PICTURES && (
            <label className="button button-small button-ghost file-button">
              Add pictures
              <input
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.gif"
                onChange={(e) => {
                  const added = [...form.newPictures, ...(e.target.files ?? [])];
                  set({ newPictures: added.slice(0, MAX_PICTURES - kept.length) });
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {errors.pictures && <p className="error">{errors.pictures}</p>}
        </fieldset>

        <fieldset className="field">
          <legend>Assets file</legend>
          <p className="hint">
            Images, designs or data that builders need, in one ZIP, RAR or 7z up to 20 MB.
          </p>
          {assetsName && (
            <p className="asset-row">
              <span>{assetsName}</span>
              <button
                type="button"
                className="text-button"
                onClick={() => set({ assets: null, removeAssets: Boolean(form.oldAssets) })}
              >
                Remove
              </button>
            </p>
          )}
          <label className="button button-small button-ghost file-button">
            Choose file
            <input
              type="file"
              accept=".zip,.rar,.7z"
              onChange={(e) => {
                const [file] = e.target.files ?? [];
                if (file) set({ assets: file });
                e.target.value = '';
              }}
            />
          </label>
        </fieldset>
        <Field
          label="Link to your own version"
          hint="Optional. Lets people compare after they finish."
          type="url"
          placeholder="https://github.com/…"
          {...text('githubUrl')}
        />
        <button type="submit" className="button button-large" disabled={busy}>
          {id ? 'Save changes' : 'Publish project'}
        </button>
      </div>
      <div className="form-preview" aria-hidden="true">
        <Pack
          preview={kept[0] ? fileUrl(kept[0].src) : previews[0]}
          project={{
            id: Number(id ?? 0),
            name: form.name,
            level: lookups.levels.find((l) => l.id === form.levelId),
          }}
        />
      </div>
    </form>
  );
}

export function Component() {
  const { id } = useParams();
  const user = useUser();
  const { state } = useLocation();
  const lookups = useQuery(queries.lookups());
  const project = useQuery({ ...queries.project(id ?? ''), enabled: Boolean(id) });
  const title = id ? 'Edit project' : 'Publish a project';

  if (!lookups.data || (id && !project.data)) return <Pending error={lookups.error ?? project.error} />;
  if (project.data && id && project.data.author.id !== user?.id) {
    return <Pending error={new ApiError('Only the person who published this project can change it.', 404)} />;
  }
  const initial = id && project.data ? fromProject(project.data) : blank((state ?? {}) as Partial<Draft>);
  return (
    <div className="page">
      <title>{`${title} | Full Snack`}</title>
      <h1>{title}</h1>
      <Editor key={id ?? 'new'} id={id} lookups={lookups.data} initial={initial} />
    </div>
  );
}
