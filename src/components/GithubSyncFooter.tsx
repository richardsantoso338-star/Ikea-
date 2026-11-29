import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  GitBranch,
  Loader2,
  UploadCloud,
  X,
} from 'lucide-react';
import { apiClient } from '../utils/apiClient';

interface GithubStatusState {
  configured: boolean;
  owner: string;
  repo: string;
  defaultBranch: string;
  localFileCount: number;
}

interface PushResultState {
  branch: string;
  commitSha: string;
  commitUrl: string;
  changedFilesCount: number;
  totalFilesScanned: number;
}

export default function GithubSyncFooter() {
  const [status, setStatus] = useState<GithubStatusState | null>(null);
  const [branch, setBranch] = useState<'main' | 'ai-studio-update'>('main');
  const [pushLoading, setPushLoading] = useState(false);
  const [zipLoading, setZipLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pushResult, setPushResult] = useState<PushResultState | null>(null);

  const loadStatus = async () => {
    try {
      const s = await apiClient.getGithubStatus();
      setStatus(s);
    } catch {
      // ignore initial status fetch error
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleDirectUploadToGithub = async () => {
    setErrorMsg(null);
    setPushResult(null);
    setPushLoading(true);
    try {
      const res = await apiClient.pushWorkspaceToGithub({
        branch,
        commitMessage: `Sync kode terbaru dari AI Studio (${new Date().toLocaleString('id-ID')})`,
      });
      setPushResult({
        branch: res.branch,
        commitSha: res.commitSha,
        commitUrl: res.commitUrl,
        changedFilesCount: res.changedFilesCount,
        totalFilesScanned: res.totalFilesScanned,
      });
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal mengunggah kode ke GitHub.');
    } finally {
      setPushLoading(false);
      void loadStatus();
    }
  };

  const handleDownloadZip = async () => {
    setErrorMsg(null);
    setZipLoading(true);
    try {
      await apiClient.downloadWorkspaceZip();
    } catch (err) {
      setErrorMsg((err as Error).message || 'Gagal mengunduh bundel ZIP.');
    } finally {
      setZipLoading(false);
    }
  };

  const repoFullName = status ? `${status.owner}/${status.repo}` : 'richardsantoso338-star/Crm-ikea';

  return (
    <footer className="glass-surface border-t border-[#1A2F4C] bg-[#06101D]/95 px-4 sm:px-6 py-2 flex flex-col gap-1.5 shrink-0 z-40">
      {(errorMsg || pushResult) && (
        <div
          className={`px-3 py-1.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
            errorMsg
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-100'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {errorMsg ? (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="truncate">{errorMsg}</span>
              </>
            ) : pushResult ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate font-semibold text-emerald-200">
                  {pushResult.changedFilesCount === 0
                    ? `Semua ${pushResult.totalFilesScanned} file sudah sinkron di branch ${pushResult.branch}`
                    : `${pushResult.changedFilesCount} file terupload ke branch ${pushResult.branch} (${pushResult.commitSha.slice(0, 7)})`}
                </span>
              </>
            ) : null}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {pushResult && pushResult.commitUrl.startsWith('https://github.com/') && (
              <a
                href={pushResult.commitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#FFDB00] hover:underline"
              >
                Lihat Commit
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setPushResult(null);
              }}
              className="p-0.5 rounded hover:bg-white/10 text-neutral-300"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-400">
          <GitBranch className="w-3.5 h-3.5 text-[#FFDB00]" />
          <span className="font-mono text-neutral-200">{repoFullName}</span>
          <select
            value={branch}
            onChange={(e) => setBranch(e.target.value as 'main' | 'ai-studio-update')}
            aria-label="Pilih branch GitHub"
            className="bg-[#0A1526] border border-[#1E3A5F] rounded-md px-2 py-0.5 text-[11px] font-mono text-[#FFDB00] focus:outline-none focus:border-[#FFDB00]"
          >
            <option value="main">main</option>
            <option value="ai-studio-update">ai-studio-update</option>
          </select>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
              status?.configured
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
            }`}
          >
            {status?.configured
              ? `Siap Sync (${status.localFileCount} file)`
              : 'Tambahkan GITHUB_TOKEN di Secrets'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={zipLoading || pushLoading}
            onClick={handleDownloadZip}
            className="px-3 py-1.5 rounded-lg bg-[#10213A] hover:bg-[#1A2F4C] border border-[#1E3A5F] text-neutral-200 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {zipLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#FFDB00]" />
            )}
            Unduh ZIP
          </button>
          <button
            type="button"
            disabled={pushLoading || zipLoading}
            onClick={handleDirectUploadToGithub}
            className="px-3.5 py-1.5 rounded-lg bg-[#FFDB00] hover:bg-[#facc15] text-[#111111] text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-[#0058A3]/30 transition-all disabled:opacity-60"
          >
            {pushLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <UploadCloud className="w-3.5 h-3.5" />
            )}
            {pushLoading ? 'Mengupload...' : 'Upload ke GitHub'}
          </button>
        </div>
      </div>
    </footer>
  );
}
