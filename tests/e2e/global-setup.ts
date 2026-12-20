import { resetTwoFactorStore } from "./fixtures";

// Each run starts with a fresh demo server, which knows no authenticator apps yet.
export default function globalSetup() {
  resetTwoFactorStore();
}
