
import React, { useState, useRef } from 'react';
import { Mission, MissionStatus } from '../types';
import { MissionIcon, CameraIcon, SpinnerIcon } from './icons';

interface DirectiveCardProps {
    mission: Mission;
    onSubmit: (id: string, report: string, image?: string | null) => Promise<void>;
}

export const DirectiveCard: React.FC<DirectiveCardProps> = ({ mission, onSubmit }) => {
    const [report, setReport] = useState('');
    const [image, setImage] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // If completed
    if (mission.status === MissionStatus.COMPLETED) {
        return (
            <div className="mt-4 border-2 border-green-500 bg-green-900/20 p-4 rounded-lg animate-pulse">
                <div className="flex items-center gap-2 mb-2 text-green-400">
                    <MissionIcon className="w-6 h-6" />
                    <h3 className="font-bold tracking-widest">MISSION ACCOMPLISHED</h3>
                </div>
                <div className="text-sm text-gray-300 italic mb-2">"{mission.description}"</div>
                <div className="text-right font-bold text-green-400">
                    +{mission.points} PP AWARDED
                </div>
                {mission.submissionText && (
                     <div className="mt-2 pt-2 border-t border-green-500/30 text-xs text-green-300">
                         REPORT: {mission.submissionText}
                     </div>
                )}
            </div>
        );
    }

    // If Assigned but not accepted yet (viewed in chat), encourage user to accept in Mission Control
    // Or allow simple submission if desired. Given the request, we direct them to Mission Control for the full experience,
    // or provide a simple text fallback here.
    const isAssigned = mission.status === MissionStatus.ASSIGNED;
    const isActive = mission.status === MissionStatus.IN_PROGRESS;

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        if (!report.trim()) return;
        
        setIsSubmitting(true);
        await onSubmit(mission.id, report, image || undefined);
        setIsSubmitting(false);
    };

    return (
        <div className={`mt-4 border-2 p-4 rounded-lg shadow-lg animate-fade-in ${isActive ? 'border-red-600 bg-red-900/10' : 'border-yellow-500 bg-yellow-900/10'}`}>
            <div className={`flex items-center justify-between mb-3 border-b pb-2 ${isActive ? 'border-red-600/50' : 'border-yellow-500/50'}`}>
                <div className={`flex items-center gap-2 animate-pulse ${isActive ? 'text-red-500' : 'text-yellow-500'}`}>
                    <span className="text-xl">⚠️</span>
                    <h3 className="font-bold tracking-widest text-sm sm:text-base">
                        {isActive ? 'ACTIVE DIRECTIVE' : 'INCOMING DIRECTIVE'}
                    </h3>
                </div>
                <span className={`${isActive ? 'bg-red-600' : 'bg-yellow-600'} text-black font-bold px-2 py-1 text-xs rounded`}>
                    {mission.points} PTS
                </span>
            </div>
            
            <p className="text-amber-300 font-bold mb-4 text-base leading-relaxed border-l-4 border-amber-500 pl-3">
                {mission.description}
            </p>

            {isAssigned && (
                <div className="text-xs text-gray-400 italic mb-2">
                    Accept this mission in Mission Control to begin full reporting.
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
                <textarea
                    value={report}
                    onChange={(e) => setReport(e.target.value)}
                    placeholder="Enter Field Report..."
                    className={`w-full bg-black/70 border text-green-400 font-mono text-sm p-3 rounded focus:outline-none min-h-[80px] ${isActive ? 'border-red-500/30 focus:border-red-500' : 'border-yellow-500/30 focus:border-yellow-500'}`}
                />
                
                <div className="flex flex-col sm:flex-row gap-2">
                    <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={`flex-1 py-2 flex items-center justify-center gap-2 border border-dashed rounded ${image ? 'border-green-500 text-green-400 bg-green-900/20' : 'border-gray-500 text-gray-400 hover:bg-gray-800'}`}
                    >
                        <CameraIcon className="w-5 h-5" />
                        <span className="text-xs font-bold">{image ? 'EVIDENCE ATTACHED' : 'ATTACH VISUAL'}</span>
                    </button>
                    
                    <button
                        type="submit"
                        disabled={!report.trim() || isSubmitting}
                        className={`flex-[2] text-black font-bold text-sm py-2 px-4 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 ${isActive ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-yellow-600 hover:bg-yellow-500'}`}
                    >
                        {isSubmitting ? (
                            <>
                                <SpinnerIcon className="w-4 h-4 animate-spin" />
                                <span>TRANSMITTING...</span>
                            </>
                        ) : (
                            'SUBMIT DIRECTIVE'
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
};
