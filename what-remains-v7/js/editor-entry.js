// Bundle entry for the Hydra web editor: exposes the 3D world, the timeline and the Hydra functions.
import { createWorld } from './world.js'
import { params, DURATION, PHASES } from './timeline.js'
import { defineHydra } from './hydra-comp.js'
window.WRK = { createWorld, params, DURATION, PHASES, defineHydra }
