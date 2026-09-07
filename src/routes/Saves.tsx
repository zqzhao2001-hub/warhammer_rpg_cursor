import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { listSaves, deleteSave, renameSave, exportSave, importSave, type SaveSlot } from '../systems/saveSystem';
import { useCampaignStore } from '../store/campaignStore';
import { getEra } from '../data/eras';
import { DIFFICULTIES } from '../types';
import { Aquila } from '../components/Aquila';

export default function Saves() {
  const navigate = useNavigate();
  const setCampaign = useCampaignStore((s) => s.setCampaign);
  const [saves, setSaves] = useState<SaveSlot[]>(() => listSaves());
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refresh = () => setSaves(listSaves());

  const handleLoad = (slot: SaveSlot) => {
    setCampaign(slot.campaign);
    navigate('/game');
  };

  const handleDelete = (id: string) => {
    if (!confirm('永久销毁这份档案？（不可撤销）')) return;
    deleteSave(id);
    refresh();
  };

  const handleStartRename = (slot: SaveSlot) => {
    setRenamingId(slot.id);
    setRenameValue(slot.name);
  };

  const handleSaveRename = () => {
    if (renamingId && renameValue.trim()) {
      renameSave(renamingId, renameValue.trim());
      setRenamingId(null);
      refresh();
    }
  };

  const handleExport = (slot: SaveSlot) => {
    const json = exportSave(slot.id);
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = slot.name.replace(/[^\w\u4e00-\u9fa5]/g, '_');
    a.download = `throne_shadow_${safeName}_${slot.id.slice(-6)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importSave(String(reader.result));
      if (result) {
        alert(`成功导入: ${result.name}`);
        refresh();
      } else {
        alert('导入失败，文件格式无效。');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen px-6 py-10 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Aquila size={40} />
          <div>
            <h1 className="text-2xl">存档室</h1>
            <p className="text-imperial-gold/60 text-xs tracking-widest">Save Chapel</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="imperial-button text-xs px-4 py-2"
            title="从 JSON 文件导入存档"
          >
            导入 JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImport}
            className="hidden"
          />
          <button onClick={() => navigate('/')} className="imperial-button text-xs px-4 py-2">
            返回
          </button>
        </div>
      </div>

      <p className="italic text-imperial-parchment/70 mb-8 text-sm">
        "每一份档案都是一颗凝固的时间晶体。轻触它，你便能回到那一刻。"
        <br />
        <span className="text-imperial-gold/60">— Adeptus Administratum 档案守则</span>
      </p>

      {saves.length === 0 ? (
        <div className="parchment-card text-center py-12">
          <p className="italic text-imperial-parchment/60">
            档案室空无一纸。你尚未保存任何战役。
          </p>
          <button onClick={() => navigate('/new')} className="imperial-button text-xs mt-6">
            开启你的第一场战役
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {saves.map((slot, idx) => {
            const era = getEra(slot.summary.eraName);
            const diff = DIFFICULTIES.find((d) => d.id === slot.summary.difficulty);
            return (
              <motion.div
                key={slot.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className="parchment-card relative group"
              >
                <div className="flex items-start justify-between mb-2">
                  {renamingId === slot.id ? (
                    <div className="flex gap-1 flex-1">
                      <input
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename();
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        autoFocus
                        className="flex-1 bg-imperial-black/60 border border-imperial-gold/50 px-2 py-1 text-sm text-imperial-gold"
                      />
                      <button onClick={handleSaveRename} className="text-xs text-imperial-gold hover:text-imperial-goldLight">
                        ✓
                      </button>
                      <button onClick={() => setRenamingId(null)} className="text-xs text-red-400">
                        ✕
                      </button>
                    </div>
                  ) : (
                    <h3
                      className="text-base text-imperial-gold cursor-pointer hover:text-imperial-goldLight"
                      onClick={() => handleStartRename(slot)}
                      title="点击重命名"
                    >
                      {slot.name}
                    </h3>
                  )}
                  {slot.summary.status !== 'active' && (
                    <span className="text-[10px] text-red-400 border border-red-400/40 px-2 py-0.5">
                      {slot.summary.status === 'death' ? 'KIA' : slot.summary.status === 'victory' ? '胜利' : '已弃'}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-imperial-gold/60 mb-3">
                  {new Date(slot.updatedAt).toLocaleString('zh-CN')}
                </p>

                <div className="text-xs text-imperial-parchment/70 space-y-1 mb-4">
                  <div>
                    <span className="text-imperial-gold/60">战役：</span>
                    {slot.summary.campaignName}
                  </div>
                  <div>
                    <span className="text-imperial-gold/60">时代：</span>
                    {era?.name ?? slot.summary.eraName}
                  </div>
                  <div>
                    <span className="text-imperial-gold/60">星域：</span>
                    {slot.summary.sector}
                  </div>
                  <div>
                    <span className="text-imperial-gold/60">难度：</span>
                    {diff?.name ?? slot.summary.difficulty} · 回溯剩 {slot.summary.rewindRemaining}
                  </div>
                  <div>
                    <span className="text-imperial-gold/60">进度：</span>
                    场景 {slot.summary.currentScene + 1} · 共 {slot.summary.totalScenes} 条日志
                  </div>
                  <div>
                    <span className="text-imperial-gold/60">队伍：</span>
                    {slot.summary.characterNames.length > 0
                      ? slot.summary.characterNames.join('、')
                      : '（未创建角色）'}
                    {slot.summary.deadCount > 0 && (
                      <span className="text-red-400/80 ml-1">· {slot.summary.deadCount} 阵亡</span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => handleLoad(slot)} className="imperial-button text-xs px-4 py-1.5">
                    载入
                  </button>
                  <button
                    onClick={() => handleExport(slot)}
                    className="imperial-button text-xs px-3 py-1.5"
                    title="导出为 JSON 文件备份"
                  >
                    导出
                  </button>
                  <button onClick={() => handleStartRename(slot)} className="imperial-button text-xs px-3 py-1.5">
                    重命名
                  </button>
                  <button onClick={() => handleDelete(slot.id)} className="danger-button text-xs px-3 py-1.5">
                    销毁
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
