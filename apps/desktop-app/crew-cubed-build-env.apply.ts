// [CREW-CUBED] Fills Crew Cubed's build variables into this process before Rerun's build-config.ts reads them.
import { crewCubedBuildEnv } from './crew-cubed-build-env'

Object.assign(process.env, crewCubedBuildEnv(process.env))
