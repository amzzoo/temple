export const PHOTO_MAPS = {
  brick: ['color', 'normal'],
  ground: ['color', 'normal'],
  stone: ['color', 'normal', 'ao'],
  paving: ['color', 'normal', 'ao'],
  wood: ['color', 'normal'],
};

export const photoPath = (kind, map) => `/textures/${kind}-${map}.webp`;

// Each image is shared by every mesh using this material. A late download
// belongs to the mode that started it and is released if the mode changed.
export function createPhotoTextures(load, refresh) {
  const maps = new Map();
  let enabled = false, generation = 0;
  function setEnabled(next) {
    if (next === enabled) return;
    enabled = next;
    const started = ++generation;
    if (!enabled) {
      for (const material of maps.values()) {
        for (const texture of Object.values(material)) texture.dispose();
      }
      maps.clear();
      return;
    }
    for (const [kind, channels] of Object.entries(PHOTO_MAPS)) {
      Promise.allSettled(channels.map(channel =>
        Promise.resolve().then(() => load(photoPath(kind, channel), channel, kind))
      )).then(results => {
        const material = {};
        results.forEach((result, i) => {
          if (result.status !== 'fulfilled') return;
          if (started === generation) material[channels[i]] = result.value;
          else result.value.dispose();
        });
        if (started !== generation) return;
        maps.set(kind, material);
        refresh();
      });
    }
  }
  return {get: kind => maps.get(kind), setEnabled};
}
