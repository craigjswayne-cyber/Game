/**
 * THE TEST PAGE'S DOOR: the match by default, or a still scene from the world
 * by ?scene=estate (the club's grounds, estatetest.ts). It is loaded only when
 * asked for, so the match page is unchanged. (2.0.0: the office scenes are
 * parked on v2.0-conditions.)
 */
const scene = new URLSearchParams(location.search).get('scene')
if (scene === 'estate') void import('./estatetest')
else void import('./main')
