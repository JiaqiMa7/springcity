
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useRef } from 'react';
import { createCitizenProfile } from '../services/geminiService';
import { Citizen, AnimationStyle } from '../types';

interface CitizenCreatorProps {
  onClose: () => void;
  onSave: (citizen: Citizen) => void;
}

const CitizenCreator: React.FC<CitizenCreatorProps> = ({ onClose, onSave }) => {
  const [description, setDescription] = useState('');
  const [customBehavior, setCustomBehavior] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const result = await createCitizenProfile(image, description, customBehavior);

      if (result) {
        if (!result.isBehaviorValid) {
          setError(`行为审核未通过: ${result.behaviorFeedback}`);
          setIsLoading(false);
          return;
        }

        const newCitizen: Citizen = {
          id: Date.now().toString(),
          name: result.name!,
          personality: result.personality!,
          visuals: result.visuals!,
          customBehavior: customBehavior,
          animationStyle: result.animationStyle || 'relax',
          happiness: 50, // Start neutral
          diary: [],
          age: 20 + Math.floor(Math.random() * 30), // Default random adult age
          familyId: 'newcomer',
          traits: result.traits || { // Fallback if AI fails to generate traits
            workAversion: 0.5,
            greed: 0.5,
            faith: 0.1,
            gluttony: 0.5,
            empathy: 0.5,
            familyResponsibility: 0.5,
            frugality: 0.5
          },
          relationships: {}
        };
        onSave(newCitizen);
      } else {
        setError("AI 生成失败，请重试。");
      }
    } catch (err) {
      setError("网络或 API 错误。");
    }
    setIsLoading(false);
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-600 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden animate-fade-in text-white">
        <div className="bg-slate-800 px-6 py-4 border-b border-slate-700 flex justify-between items-center">
          <h2 className="text-xl font-bold text-cyan-400">创建市民 (Create Citizen)</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Image Upload */}
          <div className="flex items-center gap-4">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-24 h-24 rounded-lg border-2 border-dashed border-slate-600 flex items-center justify-center cursor-pointer hover:border-cyan-500 transition-colors overflow-hidden bg-slate-800"
            >
              {image ? (
                <img src={image} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <span className="text-xs text-center text-slate-500 p-2">上传图片<br/>(Upload)</span>
              )}
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            <div className="text-sm text-slate-400 flex-1">
              上传照片以生成 3D 像素模型配色。AI 将自动提取特征。
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">外貌与性格描述 (Description)</label>
            <textarea 
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 rounded p-2 text-sm focus:outline-none focus:border-cyan-500 text-white"
              rows={2}
              placeholder="例如：一个喜欢阳光的年轻人..."
              required
            />
          </div>

          {/* Custom Behavior */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">专属行为 (Custom Behavior)</label>
            <input 
              type="text"
              value={customBehavior}
              onChange={(e) => setCustomBehavior(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 rounded p-2 text-sm focus:outline-none focus:border-cyan-500 text-white"
              placeholder="例如：打篮球，跳舞，看书..."
              required
            />
            <p className="text-[10px] text-slate-500 mt-1">AI 将审核此行为是否合规且可模拟。</p>
          </div>

          {error && (
            <div className="bg-red-900/30 border border-red-500 text-red-200 px-3 py-2 rounded text-sm">
              {error}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-3">
            <button 
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-slate-700 hover:bg-slate-600 text-sm font-medium"
            >
              取消
            </button>
            <button 
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold flex items-center gap-2 disabled:opacity-50"
            >
              {isLoading && <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>}
              生成 (Generate)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CitizenCreator;
