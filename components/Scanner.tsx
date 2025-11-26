
import React, { useState, useRef, useEffect } from 'react';
import { ChevronDownIcon, SpinnerIcon, MissionIcon } from './icons';
import { Mission, MissionStatus, MissionCategory, MissionSubcategory } from '../types';
import { getAllSongs, Song } from '../services/database'; 

// Temporary local definition if not exported from database service in this context
// In a real scenario, import these from services/database
const DEFAULT_SONGS = [
    { id: 'ES01', title: 'Come On, Come On (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 220 },
    { id: 'ES04', title: 'Moonlight Summer Dance (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 231 },
    { id: 'ES11', title: 'Some Justice Opportunity (Featuring Just B. & Gleeko) (AI Reimagine)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 225 },
];

interface ScannerProps {
    onBack: () => void;
    onAcceptMission: (mission: Mission) => Promise<void>;
}

export const ScanSongsPage: React.FC<ScannerProps> = ({ onBack, onAcceptMission }) => {
    const [viewState, setViewState] = useState<'start' | 'recording' | 'analyzing' | 'results'>('start');
    const [scannedSong, setScannedSong] = useState<Song | null>(null);
    const [scannedMinute, setScannedMinute] = useState(0);
    const [selectedChallengeType, setSelectedChallengeType] = useState<MissionCategory | null>(null);
    const [generatedChallenge, setGeneratedChallenge] = useState<Mission | null>(null);
    const [recordingProgress, setRecordingProgress] = useState(0);
    
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<BlobPart[]>([]);
    const timerRef = useRef<any>(null);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                    sampleRate: 44100
                }
            });

            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;
            chunksRef.current = [];

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            recorder.onstop = async () => {
                stream.getTracks().forEach(track => track.stop());
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                analyzeAudio(blob);
            };

            recorder.start();
            setViewState('recording');
            setRecordingProgress(0);

            let progress = 0;
            const duration = 10000; 
            const interval = 100;
            
            timerRef.current = setInterval(() => {
                progress += interval;
                setRecordingProgress((progress / duration) * 100);
                
                if (progress >= duration) {
                    stopRecording();
                }
            }, interval);

        } catch (err) {
            console.error("Mic Error:", err);
            alert("Could not access microphone. Please enable permissions.");
            setViewState('start');
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
        }
        if (timerRef.current) clearInterval(timerRef.current);
    };

    const normalizeString = (str: string) => {
        return str.toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    const analyzeAudio = async (blob: Blob) => {
        setViewState('analyzing');
        
        try {
            // Simulation logic since backend might not be reachable in this demo environment
            // In production, this would POST to / with the blob
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            // Mock Identification
            const dbSongs = await getAllSongs();
            const songsToUse = dbSongs.length > 0 ? dbSongs : DEFAULT_SONGS;
            
            // Randomly pick a song for demo purposes if simulation
            const randomSong = songsToUse[Math.floor(Math.random() * songsToUse.length)];
            const randomMinute = Math.floor(Math.random() * 4) + 1;

            setScannedSong(randomSong);
            setScannedMinute(randomMinute);
            setViewState('results');

        } catch (e) {
            console.error(e);
            setViewState('start');
        }
    };

    const handleIssueSelect = (issue: MissionSubcategory) => {
        if (!scannedSong || !selectedChallengeType) return;
        
        const challenge: Mission = {
            id: `M-${Date.now()}`,
            category: selectedChallengeType,
            subcategory: issue,
            issue: issue,
            title: `${selectedChallengeType} for ${issue}`, 
            description: `Generated Directive: Complete a ${selectedChallengeType} task focusing on ${issue} based on intel from "${scannedSong.title}".`,
            points: 60,
            status: MissionStatus.ASSIGNED
        };
        setGeneratedChallenge(challenge);
        
        setTimeout(() => {
            const el = document.getElementById('challenge-card');
            el?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    };

    const renderTimeline = () => {
        if (!scannedSong) return null;
        const totalMinutes = 4; 
        const boxes = [];
        
        for (let i = 1; i <= totalMinutes; i++) {
            const isScanned = i === scannedMinute;
            boxes.push(
                <div 
                    key={i} 
                    className={`
                        flex flex-col items-center justify-center p-4 rounded border h-24
                        ${isScanned 
                            ? 'bg-teal-900/40 border-teal-500 shadow-[0_0_15px_rgba(20,184,166,0.3)]' 
                            : 'bg-gray-900 border-gray-700 opacity-60'}
                    `}
                >
                    <span className={`text-sm font-bold uppercase mb-1 ${isScanned ? 'text-teal-400' : 'text-gray-500'}`}>
                        MINUTE {i}
                    </span>
                    <span className="text-xs text-gray-500">{(i-1)*60}-{i*60}s</span>
                    {isScanned ? (
                        <span className="text-teal-400 font-bold text-xs mt-2">✓ Scanned</span>
                    ) : (
                        <span className="text-gray-600 text-xs mt-2">Not scanned</span>
                    )}
                </div>
            );
        }
        return boxes;
    };

    if (viewState === 'results' && scannedSong) {
        return (
            <div className="flex flex-col h-full bg-black p-4 overflow-y-auto">
                 <div className="flex justify-between items-center mb-6">
                    <button onClick={() => setViewState('start')} className="text-gray-400 hover:text-white flex items-center gap-2">
                        <ChevronDownIcon className="w-4 h-4 rotate-90" /> Back to Scanner
                    </button>
                    <div className="flex items-center gap-1 text-yellow-500 font-bold text-xl">
                        🏆 255
                    </div>
                 </div>

                 <div className="w-full max-w-5xl mx-auto space-y-6 pb-24">
                    <div className="border border-yellow-500 bg-gray-900/50 rounded-xl p-6 flex flex-col md:flex-row items-center gap-6 shadow-lg">
                        <div className="w-24 h-24 bg-yellow-900/20 rounded-lg border border-yellow-500/30 flex items-center justify-center flex-shrink-0">
                            <MissionIcon className="w-10 h-10 text-yellow-500" />
                        </div>
                        <div className="flex-grow text-center md:text-left">
                            <h2 className="text-2xl md:text-3xl font-bold text-yellow-500 mb-2">{scannedSong.title}</h2>
                            <p className="text-white text-xl font-medium">{scannedSong.artist}</p>
                            <div className="flex flex-col md:flex-row gap-2 md:gap-6 mt-2 text-gray-400 text-sm">
                                <span>Album: { scannedSong.album || 'American Split AI' }</span>
                                <span className="flex items-center gap-1 justify-center md:justify-start">
                                    <span className="w-4 h-4 rounded-full border border-gray-600 inline-block"></span>
                                    {Math.floor(scannedSong.duration / 60)}:{String(scannedSong.duration % 60).padStart(2, '0')}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="border border-gray-800 bg-black/50 rounded-xl p-6">
                        <h3 className="text-yellow-500 font-bold text-lg mb-1">Song Timeline</h3>
                        <p className="text-gray-400 text-sm mb-6">You scanned Minute {scannedMinute} - challenges below are for this segment</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {renderTimeline()}
                        </div>
                    </div>

                    <div className="border border-yellow-500/50 rounded-xl p-6 bg-gray-900/30">
                        <h3 className="text-yellow-500 font-bold text-xl mb-1">Step 1: Select Challenge Type</h3>
                        <p className="text-gray-400 text-sm mb-6">Choose the type of challenge you want to complete (one type per scan)</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {[
                                { id: MissionCategory.ACTION, label: 'ACTION', desc: 'Take action on an issue' },
                                { id: MissionCategory.SHARE, label: 'SHARE', desc: 'Share on social media' },
                                { id: MissionCategory.KNOW, label: 'KNOW', desc: 'Test your knowledge' },
                                { id: MissionCategory.ALTERNATIVE, label: 'ALTERNATIVE', desc: 'Create content' },
                            ].map(cat => (
                                <button 
                                    key={cat.id}
                                    onClick={() => { setSelectedChallengeType(cat.id); setGeneratedChallenge(null); }}
                                    className={`
                                        p-6 rounded border transition-all h-32 flex flex-col items-center justify-center text-center
                                        ${selectedChallengeType === cat.id 
                                            ? 'bg-yellow-500 text-black border-yellow-600 font-bold shadow-[0_0_20px_rgba(234,179,8,0.4)]' 
                                            : 'bg-gray-900 border-gray-700 hover:border-gray-500 text-gray-300'}
                                    `}
                                >
                                    <span className={`block text-lg mb-2 ${selectedChallengeType === cat.id ? 'font-black bg-black text-yellow-500 px-2 rounded' : 'font-bold text-yellow-500'}`}>{cat.label}</span>
                                    <span className={`text-xs ${selectedChallengeType === cat.id ? 'text-black/80 font-bold' : 'text-gray-500'}`}>{cat.desc}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                     <div className={`border border-yellow-500/50 rounded-xl p-6 bg-gray-900/30 transition-all ${selectedChallengeType ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                        <h3 className="text-yellow-500 font-bold text-xl mb-1">Step 2: Select Issue Category</h3>
                        <p className="text-gray-400 text-sm mb-6">Choose the social justice issue you want to address</p>
                        
                        <div className="flex flex-wrap gap-4 justify-center md:justify-start">
                            {[
                                { id: MissionSubcategory.LOVE_HUMAN_RELATIONSHIPS, label: 'LOVE & ROMANCE', color: 'bg-pink-600 hover:bg-pink-500' },
                                { id: MissionSubcategory.RACISM, label: 'RACISM', color: 'bg-red-600 hover:bg-red-500' },
                                { id: MissionSubcategory.SEXISM, label: 'SEXISM', color: 'bg-purple-600 hover:bg-purple-500' },
                                { id: MissionSubcategory.HOMO_TRANSphobia, label: 'HOMO/TRANSPHOBIA', color: 'bg-teal-500 hover:bg-teal-400' },
                                { id: MissionSubcategory.THE_THREAT_OF_AI, label: 'THE THREAT OF A.I.', color: 'bg-yellow-600 hover:bg-yellow-500' },
                            ].map(issue => (
                                <button 
                                    key={issue.id}
                                    onClick={() => handleIssueSelect(issue.id)}
                                    className={`${issue.color} text-white font-bold py-3 px-6 rounded shadow-lg uppercase text-sm tracking-wider transition-transform transform hover:scale-105 border border-white/10`}
                                >
                                    {issue.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {generatedChallenge && (
                        <div id="challenge-card" className="mt-8 animate-fade-in">
                            <h3 className="text-white font-bold text-2xl mb-4">
                                Your {selectedChallengeType} Challenge - <span className="text-gray-400">{generatedChallenge.issue}</span>
                            </h3>
                            
                            <div className="border-2 border-yellow-500 rounded-xl p-8 bg-black relative overflow-hidden">
                                <div className="flex justify-between items-start mb-6">
                                    <span className="bg-red-500 text-white font-bold px-3 py-1 rounded text-sm uppercase">
                                        {generatedChallenge.issue}
                                    </span>
                                    <span className="bg-[#8B5CF6] text-white font-bold px-3 py-1 rounded text-sm uppercase">
                                        {generatedChallenge.category}
                                    </span>
                                </div>

                                <h4 className="text-3xl font-bold text-yellow-500 mb-4">{generatedChallenge.title}</h4>
                                <p className="text-white text-lg mb-8 leading-relaxed">
                                    {generatedChallenge.description}
                                </p>

                                <div className="border-t border-gray-800 pt-6 flex flex-col md:flex-row justify-between items-center gap-4">
                                    <div className="flex items-center gap-2 text-yellow-500 font-bold text-xl">
                                        <div className="w-8 h-8 border-2 border-yellow-500 rounded-full flex items-center justify-center">🏆</div>
                                        {generatedChallenge.points}
                                    </div>
                                    
                                    <div className="flex flex-wrap gap-3 w-full md:w-auto">
                                        <button 
                                            onClick={() => onAcceptMission(generatedChallenge)}
                                            className="w-full md:w-auto bg-yellow-600 hover:bg-yellow-500 text-black font-bold py-3 px-8 rounded shadow-lg transform transition hover:scale-105"
                                        >
                                            Accept Challenge
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                 </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-black p-4 items-center overflow-y-auto">
            <h1 className="text-4xl font-bold text-yellow-500 mb-2 mt-4 text-center">SCAN SONGS</h1>
            <p className="text-gray-400 mb-8 text-center">Identify tracks for challenges</p>

            <div className="flex gap-4 mb-8 text-sm text-gray-500">
                <div className="flex items-center gap-2"><span className="text-white">🛡️</span> Admin</div>
                <div className="flex items-center gap-2 border border-gray-700 px-3 py-1 rounded"><span className="text-white">📖</span> Resources</div>
                <div className="flex items-center gap-2 border border-gray-700 px-3 py-1 rounded"><span className="text-white">🏆</span> Leaderboard</div>
                <div className="flex items-center gap-1"><span className="text-yellow-500 text-xl font-bold">🏆 {255}</span></div>
            </div>

            <div className="w-full max-w-4xl border border-yellow-500 rounded-2xl p-8 md:p-12 relative bg-gradient-to-b from-gray-900 to-black text-center">
                <div className="absolute inset-4 border-2 border-dashed border-gray-700 rounded-xl pointer-events-none"></div>

                <h2 className="text-2xl font-bold text-yellow-500 mb-4 relative z-10">Listen & Recognize</h2>
                <p className="text-gray-300 max-w-2xl mx-auto mb-12 relative z-10">
                    Play <span className="text-white font-bold">Eddie Sing & The 31 Days</span> song off of their album <span className="text-white font-bold">American Split AI</span> on any platform and hold your device near the speakers to identify it.
                </p>

                <div className="flex flex-col items-center justify-center relative z-10">
                    <button 
                        onClick={startRecording}
                        disabled={viewState === 'recording' || viewState === 'analyzing'}
                        className="group relative flex flex-col items-center justify-center transition-transform active:scale-95 disabled:cursor-not-allowed"
                    >
                         {viewState === 'recording' ? (
                            <div className="w-24 h-24 mb-6 relative flex items-center justify-center">
                                <svg className="w-full h-full transform -rotate-90">
                                    <circle cx="48" cy="48" r="44" fill="none" stroke="#374151" strokeWidth="8" />
                                    <circle 
                                        cx="48" cy="48" r="44" 
                                        fill="none" 
                                        stroke="#EAB308" 
                                        strokeWidth="8" 
                                        strokeDasharray="276"
                                        strokeDashoffset={276 - (276 * recordingProgress / 100)}
                                        className="transition-all duration-100 ease-linear"
                                    />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center">
                                     <div className="w-8 h-8 bg-red-500 rounded-sm animate-pulse"></div>
                                </div>
                            </div>
                         ) : viewState === 'analyzing' ? (
                            <div className="w-24 h-24 mb-6 rounded-full border-4 border-yellow-500 flex items-center justify-center animate-spin">
                                <SpinnerIcon className="w-10 h-10 text-yellow-500" />
                            </div>
                         ) : (
                             <div className="w-24 h-24 mb-6 text-yellow-500 transition-colors group-hover:text-yellow-400">
                                <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full">
                                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                                    <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                                </svg>
                            </div>
                         )}
                        <span className="text-2xl font-bold text-yellow-500 mb-2">
                            {viewState === 'recording' ? 'Recording...' : viewState === 'analyzing' ? 'Identifying...' : 'Tap to Listen'}
                        </span>
                        <span className="text-gray-400 text-sm max-w-md">
                            {viewState === 'recording' ? 'Hold near speaker...' : 'Play An Eddie Sing & The 31 Days song off of American Split AI and tap here to identify it.'}
                        </span>
                    </button>
                </div>
            </div>

            <div className="mt-12 text-center max-w-2xl text-sm text-gray-400 space-y-2">
                <h3 className="text-yellow-500 font-bold text-lg mb-4">How It Works:</h3>
                <p>1. Play any Eddie Sing & The 31 Days song off of their album, American Split AI on any streaming platform.</p>
                <p>2. Tap the microphone button above</p>
                <p>3. Hold your device near the speakers for 10 seconds.</p>
                <p>4. Our system identifies the song AND which minute segment you're in</p>
                <p>5. View challenges specific to that time segment</p>
                <p>6. Complete challenges to earn points and share on social media</p>
                <p>7. Take action on social justice issues through music!</p>
            </div>
        </div>
    );
}
