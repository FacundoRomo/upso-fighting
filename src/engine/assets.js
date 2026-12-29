import { FIGHTERS } from '../data/fighters.js';
import { STAGES } from '../data/stages.js';

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn(`[Assets] Could not load ${src}`);
      resolve(null);
    };
    img.src = src;
  });
}

export class AssetStore {
  constructor() {
    this.titleBg = null;
    this.stages = {};
    this.portraits = {};
    this.sprites = {};
    this.loaded = false;
    this.progress = 0;
  }

  async loadAll(onProgress) {
    const tasks = [];

    tasks.push({
      key: 'titleBg',
      src: './assets/title-bg.png?v=10',
      assign: (img) => (this.titleBg = img),
    });

    for (const s of STAGES) {
      tasks.push({
        key: `stage:${s.id}`,
        src: `${s.image}?v=10`,
        assign: (img) => (this.stages[s.id] = img),
      });
    }

    for (const f of FIGHTERS) {
      tasks.push({
        key: `portrait:${f.id}`,
        src: `./assets/portraits/${f.id}.png?v=10`,
        assign: (img) => (this.portraits[f.id] = img),
      });
      tasks.push({
        key: `sprite:${f.id}`,
        src: `./assets/sprites/${f.id}.png?v=10`,
        assign: (img) => (this.sprites[f.id] = img),
      });
    }

    let done = 0;
    await Promise.all(
      tasks.map(async (t) => {
        const img = await loadImage(t.src);
        t.assign(img);
        done++;
        this.progress = done / tasks.length;
        if (onProgress) onProgress(this.progress);
      })
    );
    this.loaded = true;
  }
}

export const assets = new AssetStore();
