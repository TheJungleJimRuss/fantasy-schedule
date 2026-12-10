// Runs before any other app module: strips auth error params from the URL so the hash router
// never treats them as a route.
import { captureAuthRedirectError } from './data/authRedirect'

captureAuthRedirectError()
