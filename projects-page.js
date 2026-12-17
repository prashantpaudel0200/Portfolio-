(() => {
  const grid = document.getElementById('projects-grid');
  if (!grid) return;

  function makeProjectCard(project) {
    const card = document.createElement('article');
    card.className = 'glass-card project-card';

    const media = document.createElement('div');
    media.className = 'project-media';

    const image = document.createElement('img');
    image.src = project.image;
    image.alt = project.imageAlt;
    image.width = 960;
    image.height = 640;
    image.loading = 'lazy';
    media.append(image);

    const badge = document.createElement('span');
    badge.className = `project-badge status-${project.statusClass === 'built' ? 'built' : 'progress'}`;
    badge.textContent = project.status;
    media.append(badge);

    const body = document.createElement('div');
    body.className = 'project-body';

    const kind = document.createElement('p');
    kind.className = 'project-kind';
    kind.textContent = project.kind;

    const title = document.createElement('h2');
    title.textContent = project.title;

    const description = document.createElement('p');
    description.className = 'project-desc';
    description.textContent = project.description;

    const links = document.createElement('div');
    links.className = 'project-links';
    project.links.forEach((link) => {
      const anchor = document.createElement('a');
      anchor.className = 'btn btn-glass btn-sm';
      anchor.href = link.url;
      anchor.textContent = link.label;
      if (link.url.startsWith('http')) {
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
      }
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = ' ↗';
      anchor.append(arrow);
      links.append(anchor);
    });

    body.append(kind, title, description, links);
    card.append(media, body);
    return card;
  }

  async function loadProjects() {
    try {
      const response = await fetch('/api/projects');
      if (!response.ok) throw new Error('Could not load projects.');
      const { projects } = await response.json();
      if (!Array.isArray(projects) || projects.length === 0) {
        throw new Error('There are no projects to show yet.');
      }
      grid.replaceChildren(...projects.map(makeProjectCard));
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'project-list-status';
      message.setAttribute('role', 'status');
      message.textContent = error.message || 'Could not load projects. Please try again later.';
      grid.replaceChildren(message);
    }
  }

  loadProjects();
})();
