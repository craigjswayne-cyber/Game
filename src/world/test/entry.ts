/**
 * THE TEST PAGE'S DOOR: the match by default, or a still scene from the world
 * by ?scene= (the office and the title desk, officetest.ts). Each is loaded
 * only when asked for, so the match page is unchanged.
 */
const scene = new URLSearchParams(location.search).get('scene')
if (scene === 'office' || scene === 'title' || scene === 'wall') void import('./officetest')
else if (scene === 'estate') void import('./estatetest')
else void import('./main')
