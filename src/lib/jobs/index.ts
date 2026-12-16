// Importing this module registers all jobs and exposes the scheduler API.
import "./weatherJob";
import "./fitsScanJob";
import "./reportJob";
import "./scienceNewsJob";
import "./githubJob";
import "./financeSyncJob";
import "./financeSnapshotJob";
import "./cocPollJob";
import "./cocSnapshotJob";
import "./cocGamesJob";
import "./cocMetaJob";
import "./garminSyncJob";

export { startScheduler, runJob, listRegisteredJobs } from "./scheduler";
