import { ModelDownloadScheduler } from '../utils/modelDownloadCore';

export type {
  ModelDownloadItem,
  ModelDownloadLease,
  ModelDownloadPriority,
  ModelDownloadRequest,
  ModelDownloadSnapshot,
  ModelDownloadStatus,
} from '../utils/modelDownloadCore';

export const modelDownloadScheduler = new ModelDownloadScheduler();

export const acquireModelDownload =
  modelDownloadScheduler.acquireModelDownload.bind(modelDownloadScheduler);
export const promoteModelDownload =
  modelDownloadScheduler.promoteModelDownload.bind(modelDownloadScheduler);
export const reportModelDownloadProgress =
  modelDownloadScheduler.reportModelDownloadProgress.bind(modelDownloadScheduler);
export const releaseModelDownload =
  modelDownloadScheduler.releaseModelDownload.bind(modelDownloadScheduler);
export const cancelModelDownload =
  modelDownloadScheduler.cancelModelDownload.bind(modelDownloadScheduler);
export const cancelAllModelDownloads =
  modelDownloadScheduler.cancelAllModelDownloads.bind(modelDownloadScheduler);
export const getModelDownloadSnapshot =
  modelDownloadScheduler.getSnapshot.bind(modelDownloadScheduler);
export const subscribeModelDownloads =
  modelDownloadScheduler.subscribe.bind(modelDownloadScheduler);
