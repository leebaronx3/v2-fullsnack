import type { Project } from '@shared/api';
import { api } from './api';
import { plural } from './format';

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'project';

/** A README to start the builder's own repository with. */
export function projectReadme(project: Project, link: string): string {
  const { name, description, techs, steps, level, estimatedHours, author } = project;
  return [
    `# ${name}`,
    description,
    '## Built with',
    techs.map((t) => `- ${t.name}`).join('\n'),
    ...(steps.length ? ['## Steps', steps.map((s) => `- [ ] ${s.title}`).join('\n')] : []),
    '## Run it',
    '```bash\n# How to install and start your version\n```',
    '## What I would do differently',
    '_Fill this in when you finish. It is the part people ask about in interviews._',
    `---\n\n${level.name} level${estimatedHours ? `, about ${plural(estimatedHours, 'hour')}` : ''}. Based on [${name}](${link}) by ${author.username} on Full Snack.`,
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n');
}

function download(url: string, name: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

/** Only for the demo, where the file is in this browser. Otherwise the server sends it. */
export async function downloadDemoAssets(project: Project): Promise<void> {
  const { url, name } = await api<{ url: string; name: string }>(`/projects/${project.id}/assets`);
  download(url, name);
}

export function downloadReadme(project: Project): void {
  const url = URL.createObjectURL(
    new Blob([projectReadme(project, window.location.href)], { type: 'text/markdown' }),
  );
  download(url, `${slug(project.name)}-README.md`);
  URL.revokeObjectURL(url);
}
