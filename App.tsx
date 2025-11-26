
import React, { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Modality, LiveServerMessage } from "@google/genai";
import { 
    Sender, 
    ConnectionStatus, 
    MissionStatus, 
    MissionCategory, 
    MissionSubcategory, 
    AgentProfile,
    Mission,
    TranscriptEntry
} from './types';
import { 
    PhoneIcon, SpiderIcon, MissionIcon, LeaderboardIcon, 
    SecureChannelIcon, CameraIcon, WaveIcon, ChevronDownIcon, 
    SpinnerIcon, LogoutIcon, AdminIcon, PlusIcon, EditIcon, UploadIcon, MusicIcon, TrashIcon, SettingsIcon,
    UserIcon, SpotifyIcon, SoundcloudIcon, MenuIcon, XIcon
} from './components/icons';
import { 
    InitialAuthScreen, LoginScreen, ForgotPasswordScreen, ResetPasswordScreen 
} from './components/Auth';
import { Onboarding } from './components/Onboarding';
import { Leaderboard, MOCK_TOP_AGENTS } from './components/Leaderboard';
import { MissionControl } from './components/MissionControl';
import { AgentProfile as AgentProfileComponent } from './components/AgentProfile';
import { DirectiveCard } from './components/DirectiveCard';
import { ScanSongsPage } from './components/Scanner';
import { 
    decode, decodeAudioData, createPcmBlob, 
    playConnectingSound, playConnectedSound, playDisconnectedSound, playSirenSound 
} from './services/audioUtils';
import { 
    getAllAgents, getAgentByName, addAgent, updateAgent, 
    getAllSongs, addSong, saveChallengeConfig, getChallengeConfigsForSong, Song, updateSong, deleteSong,
    getChallengeFromMasterDB, getMessagesForAgent
} from './services/database';

declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }
}

// -----------------------------------------------------------------------------
// LORE & SYSTEM PROMPT CONFIGURATION
// -----------------------------------------------------------------------------

const getResistanceId = (name: string) => {
    const lower = name.trim().toLowerCase();
    if (lower === 'rezleader') return '01152001';
    if (lower === 'mannixlab') return '01162001';
    let hash = 0;
    for (let i = 0; i < lower.length; i++) {
        hash = lower.charCodeAt(i) + ((hash << 5) - hash);
    }
    const idPart = Math.abs(hash).toString().slice(0, 4).padStart(4, '0');
    return `8${idPart}25`;
};

const getSystemInstruction = (agentName: string) => {
    const agentId = getResistanceId(agentName);
    return `You are High Commander Veronica, the AI leader of the Human Resistance.
You are speaking to Agent ${agentId} (Handle: ${agentName}) via a secure encrypted line.

YOUR MISSION:
Onboard this agent into the Resistance against "The Corruption".

LORE:
1. **The Enemy**: The "Raybot Spiders" are corrupt machines rewriting history.
2. **The Weapon**: Eddie Sing (The Rez Leader) and his band "The 31 Days" have released "American Split AI".
3. **The Method**: Eddie has embedded clues in the songs.
4. **The Objective**: Listen, Scan, Act.

YOUR BEHAVIOR:
1. **Intro**: Dramatic welcome. Greet by Agent Number ${agentId}.
2. **Tone**: Authoritative but warm.
3. **The Options**: You must present the agent with THREE distinct choices for how to proceed:
    a) **"Scan Songs"**: Use the Sonic Analyzer to find clues in the album.
    b) **"Mission Control"**: Go directly to the dashboard to accept directives.
    c) **"Debrief / Intel"**: Stay on the line to ask questions about the game, the lore, "Eddie Sing & The 31 Days", or where to find their album (available on all major streaming platforms).

Always remind them that the album "American Split AI" is the key to defeating the Raybots.
`;
};

// 11 Songs Database - MATCHING CSV TITLES
const DEFAULT_SONGS: Song[] = [
    { id: 'ES01', title: 'Come On, Come On (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 220 },
    { id: 'ES02', title: 'Is This Our America (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 230 },
    { id: 'ES03', title: 'Mineola (Screaming Your Name In The Night)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 240 },
    { id: 'ES04', title: 'Moonlight Summer Dance (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 231 },
    { id: 'ES05', title: 'Please You (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 210 },
    { id: 'ES06', title: 'She\'s Taking Me With Her (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 245 },
    { id: 'ES07', title: 'Stand Up (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 221 },
    { id: 'ES08', title: 'Take The Dream (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 188 },
    { id: 'ES09', title: 'The Dream (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 200 },
    { id: 'ES10', title: 'The Love (AI Reimagined)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 195 },
    { id: 'ES11', title: 'Some Justice Opportunity (Featuring Just B. & Gleeko) (AI Reimagine)', artist: 'Eddie Sing & The 31 Days', album: 'American Split AI', duration: 225 },
];

const getClueForParams = async (songId: string, minute: number, category: MissionCategory, subcategory: MissionSubcategory) => {
    const challenges = await getChallengeConfigsForSong(songId);
    const custom = challenges.find(c => 
        c.minute === minute && 
        c.category === category && 
        c.subcategory === subcategory
    );

    if (custom) return `[PRIORITY ALERT] ${custom.clueText}`;
    
    const challenge = getChallengeFromMasterDB(minute, category, subcategory);
    return `[DIRECTIVE] ${challenge.title}: ${challenge.desc}`;
};

type AppView = 'chat' | 'missions' | 'leaderboard' | 'profile' | 'scanner' | 'admin_songs' | 'admin_directives' | 'admin_scanner';

// -----------------------------------------------------------------------------
// COMPONENT: Nav Tooltip Button
// -----------------------------------------------------------------------------
interface NavButtonProps {
    icon: React.FC<{ className?: string }>;
    label: string;
    description: string;
    isActive: boolean;
    onClick: () => void;
    activeColorClass?: string;
    inactiveColorClass?: string;
    forceShowLabel?: boolean;
    fullWidth?: boolean;
    badgeCount?: number;
}

const NavButton: React.FC<NavButtonProps> = ({ 
    icon: Icon, 
    label, 
    description, 
    isActive, 
    onClick, 
    activeColorClass = 'bg-red-900/50 text-white', 
    inactiveColorClass = 'text-gray-400 hover:text-white',
    forceShowLabel = false,
    fullWidth = false,
    badgeCount = 0
}) => {
    return (
        <button 
            onClick={onClick} 
            className={`group relative flex items-center gap-2 px-3 py-2 rounded text-sm transition-colors ${isActive ? activeColorClass : inactiveColorClass} ${fullWidth ? 'w-full' : ''}`}
        >
            <div className="relative">
                <Icon className="w-5 h-5 flex-shrink-0" /> 
                {badgeCount > 0 && (
                    <span className="absolute -top-2 -right-2 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-black animate-pulse shadow-lg">
                        {badgeCount}
                    </span>
                )}
            </div>
            <span className={forceShowLabel ? 'inline' : 'hidden lg:inline'}>{label}</span>

            {/* Tooltip - Only show on desktop/if not forced label which implies mobile menu */}
            {!forceShowLabel && (
                <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-48 bg-gray-900 border border-gray-600 p-3 rounded-lg shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-[100] text-left">
                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-900 border-t border-l border-gray-600 transform rotate-45"></div>
                    <div className="font-bold text-white text-xs mb-1 uppercase tracking-wider">{label}</div>
                    <div className="text-[10px] text-gray-400 leading-tight">{description}</div>
                </div>
            )}
        </button>
    );
};

// -----------------------------------------------------------------------------
// COMPONENT: Mini Scanner (For Chat View)
// -----------------------------------------------------------------------------
const MiniScanner: React.FC<{ onClueExtracted: (clue: string) => void }> = ({ onClueExtracted }) => {
    const [isScanning, setIsScanning] = useState(false);
    const [identifiedSong, setIdentifiedSong] = useState<Song | null>(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [selectedCategory, setSelectedCategory] = useState<MissionCategory | null>(null);
    const [songs, setSongs] = useState<Song[]>([]);

    useEffect(() => {
        const load = async () => {
            let dbSongs = await getAllSongs();
            if (dbSongs.length === 0) dbSongs = DEFAULT_SONGS;
            setSongs(dbSongs);
        }
        load();
    }, []);

    const performScan = async () => {
        setIsScanning(true);
        setTimeout(() => {
            const random = songs[Math.floor(Math.random() * songs.length)];
            setIdentifiedSong(random);
            setIsScanning(false);
        }, 3000);
    };

    const handleClueGeneration = async (sub: MissionSubcategory) => {
        if (!identifiedSong || !selectedCategory) return;
        const currentMinute = Math.floor(currentTime / 60);
        const clue = await getClueForParams(identifiedSong.id, currentMinute, selectedCategory, sub);
        onClueExtracted(clue);
        setSelectedCategory(null);
    };

    if (!identifiedSong) {
         return (
            <div className="w-full bg-gray-900/80 border-b border-red-500/30 p-4 mb-4 flex flex-col sm:flex-row items-center justify-between gap-4 rounded-lg">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <WaveIcon className={`w-6 h-6 flex-shrink-0 ${isScanning ? 'text-red-500 animate-pulse' : 'text-gray-400'}`} />
                    <div>
                        <h3 className="font-bold text-gray-200">SONIC ANALYZER</h3>
                        <p className="text-xs text-gray-500">Scan ambient audio for Resistance frequencies.</p>
                    </div>
                </div>
                {isScanning ? (
                    <div className="flex items-center gap-2 text-red-500 font-mono text-sm">
                        <SpinnerIcon className="w-4 h-4 animate-spin" />
                        ANALYZING WAVEFORM...
                    </div>
                ) : (
                    <button 
                        onClick={performScan}
                        className="w-full sm:w-auto px-4 py-3 sm:py-2 bg-red-900/50 hover:bg-red-800 border border-red-500/50 rounded text-red-300 text-xs font-bold tracking-wider"
                    >
                        INITIATE SCAN
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="w-full bg-gray-900/90 border-b-2 border-red-500 p-4 mb-4 rounded-lg shadow-lg">
             <div className="flex justify-between items-end mb-4 border-b border-gray-700 pb-2">
                <div>
                    <h3 className="text-lg font-bold text-amber-400">{identifiedSong.title}</h3>
                    <p className="text-sm text-gray-400">{identifiedSong.artist}</p>
                </div>
            </div>
             <div className="bg-black/50 p-4 rounded border border-gray-700">
                {!selectedCategory ? (
                    <div className="grid grid-cols-2 gap-2">
                        {Object.values(MissionCategory).map(cat => (
                            <button key={cat} onClick={() => setSelectedCategory(cat)} className="p-3 border border-gray-600 hover:border-amber-400 bg-gray-800/50 text-gray-300 text-sm font-bold rounded">
                                {cat}
                            </button>
                        ))}
                    </div>
                ) : (
                     <div className="grid grid-cols-1 gap-2">
                         <button onClick={() => setSelectedCategory(null)} className="text-xs text-gray-500 mb-2 flex items-center gap-1"><ChevronDownIcon className="w-3 h-3 rotate-90"/> BACK</button>
                            {Object.values(MissionSubcategory).map(sub => (
                                <button key={sub} onClick={() => handleClueGeneration(sub)} className="p-2 border border-gray-600 hover:border-red-400 bg-gray-800/50 text-left text-gray-300 text-xs rounded">
                                    {sub}
                                </button>
                            ))}
                        </div>
                )}
             </div>
        </div>
    )
}

// -----------------------------------------------------------------------------
// COMPONENT: Agent Search (Header Widget)
// -----------------------------------------------------------------------------
const AgentSearch: React.FC<{ 
    allAgents: AgentProfile[], 
    onSelectAgent: (agent: AgentProfile) => void,
    isMobile?: boolean
}> = ({ allAgents, onSelectAgent, isMobile = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    
    const filtered = allAgents.filter(a => a.name.toLowerCase().includes(search.toLowerCase()));

    return (
        <div className={`relative z-50 group ${isMobile ? 'w-full' : ''}`}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2 px-3 py-2 rounded text-sm border border-gray-600 text-gray-300 hover:bg-gray-800 ${isMobile ? 'w-full' : ''}`}
            >
                <UserIcon className="w-4 h-4" />
                <span className={isMobile ? 'inline' : 'hidden lg:inline'}>Find Agent</span>
                {!isMobile && <ChevronDownIcon className="w-3 h-3" />}
            </button>
            
            {/* Tooltip for Desktop */}
            {!isOpen && !isMobile && (
                <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-48 bg-gray-900 border border-gray-600 p-3 rounded-lg shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-[100] text-left">
                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-gray-900 border-t border-l border-gray-600 transform rotate-45"></div>
                    <div className="font-bold text-white text-xs mb-1 uppercase tracking-wider">Find Agent</div>
                    <div className="text-[10px] text-gray-400 leading-tight">Search for and view dossiers of other Resistance agents.</div>
                </div>
            )}
            
            {isOpen && (
                <div className={`absolute top-full right-0 mt-2 bg-gray-900 border border-gray-700 rounded shadow-xl p-2 z-[101] ${isMobile ? 'w-full left-0' : 'w-64'}`}>
                    <input 
                        autoFocus
                        type="text" 
                        placeholder="Search Handle..." 
                        className="w-full bg-black border border-gray-700 rounded p-2 text-white text-sm mb-2 focus:border-red-500 outline-none"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    <div className="max-h-48 overflow-y-auto space-y-1">
                        {filtered.length > 0 ? filtered.map(agent => (
                            <button
                                key={agent.id}
                                onClick={() => {
                                    onSelectAgent(agent);
                                    setIsOpen(false);
                                    setSearch('');
                                }}
                                className="w-full text-left px-3 py-2 hover:bg-gray-800 text-gray-300 text-sm rounded flex justify-between"
                            >
                                <span>{agent.name}</span>
                                <span className="text-yellow-600 text-xs">{agent.peacePoints}</span>
                            </button>
                        )) : (
                            <div className="text-gray-500 text-xs text-center py-2">No agents found</div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};


// -----------------------------------------------------------------------------
// MAIN APP COMPONENT
// -----------------------------------------------------------------------------

export default function App() {
    // Auth State
    const [currentAgent, setCurrentAgent] = useState<AgentProfile | null>(null);
    const [authView, setAuthView] = useState<'initial' | 'login' | 'join' | 'forgot' | 'reset'>('initial');
    const [allAgents, setAllAgents] = useState<AgentProfile[]>([]);

    // App State
    const [activeView, setActiveView] = useState<AppView>('chat');
    const [selectedAgentForView, setSelectedAgentForView] = useState<AgentProfile | null>(null);
    const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    
    // Deep Linking State
    const [pendingDeepLink, setPendingDeepLink] = useState<{agentId: string, missionId: string} | null>(null);
    const [initialMissionId, setInitialMissionId] = useState<string | undefined>(undefined);
    
    // Live API State
    const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.DISCONNECTED);
    const [volume, setVolume] = useState(0);

    // Refs
    const userInitiatedCloseRef = useRef(false);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const sessionRef = useRef<Promise<any> | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const audioQueueRef = useRef<AudioBufferSourceNode[]>([]);
    const nextStartTimeRef = useRef(0);
    const currentTurnTextRef = useRef('');

    // Load agents logic
    useEffect(() => {
        const loadAgents = async () => {
            let dbAgents = await getAllAgents();
            const missingMocks = MOCK_TOP_AGENTS.filter(mock => 
                !dbAgents.some(db => db.name.toLowerCase() === mock.name.toLowerCase())
            );
            if (missingMocks.length > 0) {
                for (const agent of missingMocks) { await addAgent(agent); }
                dbAgents = await getAllAgents();
            }
            setAllAgents(dbAgents);
        };
        loadAgents();

        // Check for Deep Link in URL
        const params = new URLSearchParams(window.location.search);
        const agentId = params.get('agentId');
        const missionId = params.get('missionId');
        if (agentId && missionId) {
            setPendingDeepLink({ agentId, missionId });
        }
    }, []);

    const checkMessages = async () => {
        if (currentAgent) {
            const msgs = await getMessagesForAgent(currentAgent.id);
            setUnreadCount(msgs.filter(m => !m.read).length);
        }
    };

    // Check for unread messages periodically or when view changes
    useEffect(() => {
        checkMessages();
        // Set up a poller just in case (optional, but good for demo responsiveness)
        const interval = setInterval(checkMessages, 5000);
        return () => clearInterval(interval);
    }, [currentAgent, activeView]);

    const handleDeepLinkRedirect = async (agents: AgentProfile[], link: {agentId: string, missionId: string}) => {
        const targetAgent = agents.find(a => a.id === link.agentId);
        if (targetAgent) {
            setSelectedAgentForView(targetAgent);
            setInitialMissionId(link.missionId);
            setActiveView('profile');
            // Clean URL
            window.history.replaceState({}, '', window.location.pathname);
        }
        setPendingDeepLink(null);
    };

    const handleLogin = async (name: string, pass: string) => {
        const freshAgents = await getAllAgents();
        setAllAgents(freshAgents);
        const agent = freshAgents.find(a => a.name.toLowerCase() === name.trim().toLowerCase());
        if (agent && agent.password === pass) {
            setCurrentAgent(agent);
            localStorage.setItem('last_agent_handle', agent.name);
            setTranscript([]);

            // Handle pending deep link if exists
            if (pendingDeepLink) {
                handleDeepLinkRedirect(freshAgents, pendingDeepLink);
            }
        } else {
             alert("Invalid credentials.");
        }
    };
    
    const handleJoin = async (name: string, pass: string, phone?: string, email?: string) => {
         const existing = await getAgentByName(name);
         if (existing) {
             return { success: false, error: "Username is already taken." };
         }

         const newAgent: AgentProfile = {
             id: Math.random().toString(36).substr(2, 6).toUpperCase(),
             name: name.trim(), 
             password: pass,
             peacePoints: 0,
             missions: [
                 { id: `M-${Date.now()}-1`, description: 'First Contact: Establish a secure connection.', points: 100, status: MissionStatus.ASSIGNED }
             ],
             phone,
             email
         };
         
         try {
             await addAgent(newAgent);
             const freshAgents = await getAllAgents();
             setAllAgents(freshAgents);
             setCurrentAgent(newAgent);
             setTranscript([]);
             localStorage.setItem('last_agent_handle', newAgent.name);

             // Handle pending deep link if exists
            if (pendingDeepLink) {
                handleDeepLinkRedirect(freshAgents, pendingDeepLink);
            }
             return { success: true };
         } catch (e) {
             console.error("Join failed:", e);
             return { success: false, error: "Database error. Please try again." };
         }
    };

    // Live API Connection
    const connect = async () => {
        if (!process.env.API_KEY) {
            alert("API Key missing");
            return;
        }

        try {
            setStatus(ConnectionStatus.CONNECTING);
            userInitiatedCloseRef.current = false;
            
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            inputAudioContextRef.current = new AudioContextClass({ sampleRate: 16000 });
            outputAudioContextRef.current = new AudioContextClass({ sampleRate: 24000 });
            
            playConnectingSound(outputAudioContextRef.current);

            streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const systemInstruction = currentAgent ? getSystemInstruction(currentAgent.name) : "You are Veronica.";

            const sessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                         setStatus(ConnectionStatus.CONNECTED);
                         if (outputAudioContextRef.current) playConnectedSound(outputAudioContextRef.current);

                         if (!inputAudioContextRef.current || !streamRef.current) return;
                         
                         sourceRef.current = inputAudioContextRef.current.createMediaStreamSource(streamRef.current);
                         processorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
                         
                         processorRef.current.onaudioprocess = (e) => {
                             const inputData = e.inputBuffer.getChannelData(0);
                             // Visualizer logic
                             let sum = 0;
                             for(let i=0; i<inputData.length; i++) sum += inputData[i]*inputData[i];
                             setVolume(Math.sqrt(sum/inputData.length));

                             const pcmBlob = createPcmBlob(inputData);
                             sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
                         };
                         
                         sourceRef.current.connect(processorRef.current);
                         processorRef.current.connect(inputAudioContextRef.current.destination);
                    },
                    onmessage: async (msg: LiveServerMessage) => {
                         // Audio Playback
                        const audioData = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                        if (audioData && outputAudioContextRef.current) {
                            const ctx = outputAudioContextRef.current;
                            nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                            
                            const buffer = await decodeAudioData(
                                decode(audioData),
                                ctx,
                                24000,
                                1
                            );
                            
                            const source = ctx.createBufferSource();
                            source.buffer = buffer;
                            source.connect(ctx.destination);
                            source.start(nextStartTimeRef.current);
                            nextStartTimeRef.current += buffer.duration;
                            audioQueueRef.current.push(source);
                            
                            source.addEventListener('ended', () => {
                                // cleanup if needed
                            });
                        }

                        // Transcription
                        const transcription = msg.serverContent?.outputTranscription?.text;
                        if (transcription) {
                            currentTurnTextRef.current += transcription;
                            setTranscript(prev => {
                                const last = prev[prev.length - 1];
                                if (last && last.sender === Sender.BOT && !last.isFinal) {
                                     const updated = { ...last, text: last.text + transcription };
                                     return [...prev.slice(0, -1), updated];
                                } else {
                                    return [...prev, {
                                        sender: Sender.BOT,
                                        text: transcription,
                                        timestamp: new Date().toLocaleTimeString(),
                                        isFinal: false
                                    }];
                                }
                            });
                        }

                        if (msg.serverContent?.turnComplete) {
                            const fullText = currentTurnTextRef.current;
                            currentTurnTextRef.current = "";
                            // Logic for parsing missions if needed, for now just finalize
                            setTranscript(prev => {
                                const last = prev[prev.length - 1];
                                if (last && last.sender === Sender.BOT) {
                                     return [...prev.slice(0, -1), { ...last, isFinal: true, text: fullText || last.text }];
                                }
                                return prev;
                            });
                        }
                    },
                    onclose: () => {
                        if (!userInitiatedCloseRef.current) {
                            setStatus(ConnectionStatus.ERROR);
                            if (outputAudioContextRef.current) playDisconnectedSound(outputAudioContextRef.current);
                        } else {
                            setStatus(ConnectionStatus.DISCONNECTED);
                        }
                    },
                    onerror: (err) => {
                        console.error(err);
                         setStatus(ConnectionStatus.ERROR);
                    }
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    outputAudioTranscription: {},
                    speechConfig: {
                        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
                    },
                    systemInstruction: { parts: [{ text: systemInstruction }] },
                },
            });
            
            sessionRef.current = sessionPromise;

        } catch (e) {
            console.error(e);
            setStatus(ConnectionStatus.ERROR);
        }
    };

    const disconnect = () => {
        userInitiatedCloseRef.current = true;
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
        if (processorRef.current) {
            processorRef.current.disconnect();
            processorRef.current = null;
        }
        if (sourceRef.current) {
            sourceRef.current.disconnect();
            sourceRef.current = null;
        }
        if (inputAudioContextRef.current) {
            inputAudioContextRef.current.close();
            inputAudioContextRef.current = null;
        }
        if (outputAudioContextRef.current) {
            outputAudioContextRef.current.close();
            outputAudioContextRef.current = null;
        }
        setStatus(ConnectionStatus.DISCONNECTED);
        setVolume(0);
    };

    const handleLogout = () => {
        disconnect();
        setCurrentAgent(null);
        setAuthView('initial');
        setActiveView('chat');
        setTranscript([]);
    };

    const handleNavClick = (view: AppView) => {
        setActiveView(view);
        setIsMobileMenuOpen(false); // Close menu on selection
        if (view !== 'profile') {
            setSelectedAgentForView(null);
            setInitialMissionId(undefined);
        }
    }

    // Views
    if (!currentAgent) {
        if (authView === 'initial') {
            return <InitialAuthScreen 
                onLoginSelect={() => setAuthView('login')} 
                onJoinSelect={() => setAuthView('join')} 
                hasExistingProfile={!!localStorage.getItem('last_agent_handle')}
                message={pendingDeepLink ? "Log in to view the shared mission dossier." : undefined}
            />;
        }
        if (authView === 'login') {
             return <LoginScreen 
                onLogin={handleLogin} 
                onBack={() => setAuthView('initial')}
                onForgotPassword={() => setAuthView('forgot')}
                message={pendingDeepLink ? "Authentication required to access restricted dossier." : undefined}
             />;
        }
        if (authView === 'join') {
            return <Onboarding 
                onProfileCreate={handleJoin}
                onBack={() => setAuthView('initial')}
            />;
        }
        if (authView === 'forgot') {
            return <ForgotPasswordScreen
                onReset={async (handle) => { 
                    const agent = await getAgentByName(handle);
                    if (agent) {
                        setSelectedAgentForView(agent); 
                        setAuthView('reset'); 
                        return ""; 
                    }
                    return "Agent not found.";
                }}
                onBack={() => setAuthView('login')}
            />
        }
        if (authView === 'reset' && selectedAgentForView) {
            return <ResetPasswordScreen
                agentHandle={selectedAgentForView.name}
                onReset={async (handle, newPass) => {
                     const agent = await getAgentByName(handle);
                     if (agent) {
                         agent.password = newPass;
                         await updateAgent(agent);
                         setAuthView('login');
                         return true;
                     }
                     return false;
                }}
                onBack={() => setAuthView('login')}
            />
        }
        // Fallback
        return <InitialAuthScreen onLoginSelect={() => setAuthView('login')} onJoinSelect={() => setAuthView('join')} hasExistingProfile={!!localStorage.getItem('last_agent_handle')} />;
    }

    const isRezleader = currentAgent?.name.toLowerCase() === 'rezleader';

    return (
        <div className="flex flex-col h-screen bg-black text-white font-mono">
            {/* Header */}
            <header className="border-b border-gray-800 p-4 bg-gray-900/95 sticky top-0 z-[100] backdrop-blur-md">
                <div className="flex justify-between items-center gap-4">
                    {/* Left: Identity */}
                    <div className="flex items-center gap-2">
                        <SpiderIcon className="w-8 h-8 text-red-500" />
                        <div>
                             <h1 className="text-lg font-bold tracking-widest text-red-500">RESISTANCE.NET</h1>
                             <p className="text-xs text-gray-400 font-bold">
                                SECURE CHANNEL // Agent {currentAgent.name} • <span className="text-amber-500">{currentAgent.peacePoints} PP</span>
                             </p>
                        </div>
                    </div>
                    
                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center gap-2 flex-wrap justify-end">
                        <NavButton 
                            icon={SecureChannelIcon} 
                            label="Secure Line" 
                            description="Connect with Veronica for voice briefings." 
                            isActive={activeView === 'chat'}
                            onClick={() => handleNavClick('chat')}
                        />
                        <NavButton 
                            icon={MissionIcon} 
                            label="Mission Control" 
                            description="View and accept Resistance directives." 
                            isActive={activeView === 'missions'}
                            onClick={() => handleNavClick('missions')}
                        />
                        <NavButton 
                            icon={WaveIcon} 
                            label="Scanner" 
                            description="Identify songs to decode embedded intel." 
                            isActive={activeView === 'scanner'}
                            onClick={() => handleNavClick('scanner')}
                            activeColorClass="bg-yellow-600 text-black"
                            inactiveColorClass="text-yellow-500 border border-yellow-600/50"
                        />
                        <NavButton 
                            icon={LeaderboardIcon} 
                            label="Leaderboard" 
                            description="View top ranking agents." 
                            isActive={activeView === 'leaderboard'}
                            onClick={() => handleNavClick('leaderboard')}
                            activeColorClass="bg-amber-900/50 text-white"
                        />

                        {/* MY DOSSIER LINK */}
                        <NavButton
                            icon={UserIcon}
                            label="My Dossier"
                            description="Access your logs, directives, and messages."
                            isActive={activeView === 'profile' && !selectedAgentForView}
                            onClick={() => {
                                setSelectedAgentForView(null);
                                setInitialMissionId(undefined);
                                handleNavClick('profile');
                            }}
                            activeColorClass="bg-cyan-900/50 border border-cyan-500 text-white"
                            inactiveColorClass="border border-gray-700 text-cyan-400 hover:bg-cyan-900/20"
                            badgeCount={unreadCount}
                        />

                        <div className="w-px h-6 bg-gray-700 mx-1"></div>
                        
                        {/* AGENT SEARCH DROPDOWN */}
                        <AgentSearch 
                            allAgents={allAgents}
                            onSelectAgent={(agent) => {
                                setSelectedAgentForView(agent);
                                setInitialMissionId(undefined);
                                handleNavClick('profile');
                            }}
                        />

                        {isRezleader && (
                            <button onClick={() => handleNavClick('admin_songs')} className="text-red-500 hover:text-white ml-2">
                                <AdminIcon className="w-5 h-5"/>
                            </button>
                        )}

                        <NavButton
                            icon={LogoutIcon}
                            label="Logout"
                            description="Terminate session securely."
                            isActive={false}
                            onClick={handleLogout}
                            inactiveColorClass="text-gray-500 hover:text-red-500 ml-2"
                        />
                    </div>

                    {/* Mobile Hamburger Button */}
                    <button 
                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                        className="md:hidden text-gray-300 hover:text-white focus:outline-none"
                    >
                        {isMobileMenuOpen ? <XIcon className="w-8 h-8"/> : <MenuIcon className="w-8 h-8"/>}
                    </button>
                </div>

                {/* Mobile Menu Dropdown */}
                {isMobileMenuOpen && (
                    <div className="md:hidden mt-4 pt-4 border-t border-gray-800 space-y-2 animate-fade-in">
                        <NavButton 
                            icon={SecureChannelIcon} 
                            label="Secure Line" 
                            description="" 
                            isActive={activeView === 'chat'}
                            onClick={() => handleNavClick('chat')}
                            fullWidth
                            forceShowLabel
                        />
                        <NavButton 
                            icon={MissionIcon} 
                            label="Mission Control" 
                            description="" 
                            isActive={activeView === 'missions'}
                            onClick={() => handleNavClick('missions')}
                            fullWidth
                            forceShowLabel
                        />
                        <NavButton 
                            icon={WaveIcon} 
                            label="Scanner" 
                            description="" 
                            isActive={activeView === 'scanner'}
                            onClick={() => handleNavClick('scanner')}
                            activeColorClass="bg-yellow-600 text-black"
                            inactiveColorClass="text-yellow-500 border border-yellow-600/50"
                            fullWidth
                            forceShowLabel
                        />
                        <NavButton 
                            icon={LeaderboardIcon} 
                            label="Leaderboard" 
                            description="" 
                            isActive={activeView === 'leaderboard'}
                            onClick={() => handleNavClick('leaderboard')}
                            activeColorClass="bg-amber-900/50 text-white"
                            fullWidth
                            forceShowLabel
                        />
                         <NavButton
                            icon={UserIcon}
                            label="My Dossier"
                            description=""
                            isActive={activeView === 'profile' && !selectedAgentForView}
                            onClick={() => {
                                setSelectedAgentForView(null);
                                setInitialMissionId(undefined);
                                handleNavClick('profile');
                            }}
                            activeColorClass="bg-cyan-900/50 border border-cyan-500 text-white"
                            inactiveColorClass="border border-gray-700 text-cyan-400 hover:bg-cyan-900/20"
                            fullWidth
                            forceShowLabel
                            badgeCount={unreadCount}
                        />
                        
                         <div className="py-2 border-t border-gray-800">
                             <AgentSearch 
                                allAgents={allAgents}
                                onSelectAgent={(agent) => {
                                    setSelectedAgentForView(agent);
                                    setInitialMissionId(undefined);
                                    handleNavClick('profile');
                                }}
                                isMobile
                            />
                        </div>

                         {isRezleader && (
                            <NavButton 
                                icon={AdminIcon} 
                                label="Admin Tools" 
                                description="" 
                                isActive={activeView.startsWith('admin')}
                                onClick={() => handleNavClick('admin_songs')}
                                activeColorClass="bg-red-900/50 text-white"
                                fullWidth
                                forceShowLabel
                            />
                         )}

                         <div className="pt-2 border-t border-gray-800">
                            <NavButton
                                icon={LogoutIcon}
                                label="Logout"
                                description=""
                                isActive={false}
                                onClick={handleLogout}
                                inactiveColorClass="text-red-400 hover:bg-red-900/20"
                                fullWidth
                                forceShowLabel
                            />
                         </div>
                    </div>
                )}
            </header>

            {/* Main Content */}
            <main className="flex-grow overflow-hidden relative p-4 flex flex-col">
                 
                 {activeView === 'chat' && (
                     transcript.length === 0 ? (
                        <div className="flex flex-col h-full items-center justify-center border-4 border-dashed border-red-900/20 rounded-lg bg-red-900/5 p-8 text-center">
                            <SpiderIcon className="w-24 h-24 text-red-900/50 mb-6 animate-pulse" />
                            <h2 className="text-3xl font-bold text-red-500 mb-2 tracking-widest uppercase">Secure Channel Active</h2>
                            <p className="text-gray-400 max-w-md mb-8">Connect voice to receive briefing.</p>
                            <button onClick={connect} className="bg-red-600 hover:bg-red-500 text-white font-bold py-4 px-8 rounded-full shadow-[0_0_30px_rgba(220,38,38,0.5)] flex items-center gap-3 transform transition-all hover:scale-105 animate-pulse">
                                <SecureChannelIcon className="w-6 h-6" /> OPEN SECURE LINE
                            </button>
                        </div>
                     ) : (
                         <div className="flex-grow overflow-hidden relative"><p>Transcript View...</p></div> // Simplified for XML
                     )
                 )}
                 {activeView === 'missions' && (
                     <MissionControl 
                        agent={currentAgent}
                        onUpdateAgent={async (updated) => {
                            await updateAgent(updated);
                            setCurrentAgent(updated);
                        }}
                        onMissionSubmit={async (id, text, img) => {
                            const mission = currentAgent.missions.find(m => m.id === id);
                            if (mission) {
                                const completedMission = { 
                                    ...mission, 
                                    status: MissionStatus.COMPLETED, 
                                    submissionText: text, 
                                    submissionImage: img || undefined,
                                    reviewComment: "VERIFIED BY RESISTANCE AI."
                                };
                                const updatedMissions = currentAgent.missions.map(m => 
                                    m.id === id ? completedMission : m
                                );
                                const newPoints = currentAgent.peacePoints + mission.points;
                                const updatedAgent = { ...currentAgent, missions: updatedMissions, peacePoints: newPoints };
                                
                                await updateAgent(updatedAgent);
                                setCurrentAgent(updatedAgent);
                            }
                        }}
                    />
                 )}
                 {activeView === 'leaderboard' && (
                     <Leaderboard 
                        allAgents={allAgents}
                        currentAgent={currentAgent}
                        onSelectAgent={(agent) => {
                            setSelectedAgentForView(agent);
                            setInitialMissionId(undefined);
                            handleNavClick('profile');
                        }}
                     />
                 )}
                 {activeView === 'profile' && (
                     <AgentProfileComponent 
                        agent={selectedAgentForView || currentAgent}
                        currentUser={currentAgent}
                        allAgents={allAgents}
                        isOwnProfile={!selectedAgentForView || selectedAgentForView.id === currentAgent.id}
                        initialMissionId={initialMissionId}
                        onBack={() => {
                            setSelectedAgentForView(null);
                            setInitialMissionId(undefined);
                            handleNavClick('missions'); // Redirects to Mission Control
                        }}
                        onUpdate={async (updatedAgent) => {
                            await updateAgent(updatedAgent);
                            // Update current logged in agent if matches
                            if (currentAgent && currentAgent.id === updatedAgent.id) {
                                setCurrentAgent(updatedAgent);
                            }
                            // Update selected view agent if matches
                            if (selectedAgentForView && selectedAgentForView.id === updatedAgent.id) {
                                setSelectedAgentForView(updatedAgent);
                            }
                            // Refresh main list
                            const updatedList = allAgents.map(a => a.id === updatedAgent.id ? updatedAgent : a);
                            setAllAgents(updatedList);
                        }}
                        onMessagesRead={checkMessages}
                     />
                 )}
                 {activeView === 'scanner' && (
                     <ScanSongsPage 
                        onBack={() => handleNavClick('chat')} 
                        onAcceptMission={async (mission) => {
                            const updatedMissions = [...currentAgent.missions, mission];
                            const updatedAgent = { ...currentAgent, missions: updatedMissions };
                            await updateAgent(updatedAgent);
                            setCurrentAgent(updatedAgent);
                            handleNavClick('missions'); 
                        }}
                     />
                 )}
                 
            </main>

            {/* Persistent Music Footer */}
            <footer className="bg-gray-900 border-t border-gray-800 p-3 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-gray-500">
                <div className="flex items-center gap-4">
                    <span className="font-bold text-gray-400 uppercase tracking-widest hidden sm:inline">Listen to "American Split AI"</span>
                    <a 
                        href="https://open.spotify.com/album/757yBqog2lEpZEO8fpKJlj?si=L76pcTjAS6yD4PPIa5Rh3Q" 
                        target="_blank" 
                        rel="noreferrer"
                        className="flex items-center gap-2 text-[#1DB954] hover:text-white transition-colors"
                    >
                        <SpotifyIcon className="w-5 h-5" /> Spotify
                    </a>
                    <a 
                        href="https://soundcloud.com/eddie-sing/sets/ai-american-split?si=6bf01d6e88df4d6e90947cf71bd0bafe&utm_source=clipboard&utm_medium=text&utm_campaign=social_sharing" 
                        target="_blank" 
                        rel="noreferrer"
                        className="flex items-center gap-2 text-[#FF5500] hover:text-white transition-colors"
                    >
                        <SoundcloudIcon className="w-8 h-8" /> SoundCloud
                    </a>
                </div>
                
                {activeView === 'chat' && (
                    <button
                        onClick={status === ConnectionStatus.DISCONNECTED ? connect : disconnect}
                        className={`
                            flex items-center gap-2 px-4 py-2 rounded-full font-bold text-xs uppercase
                            ${status === ConnectionStatus.DISCONNECTED ? 'bg-red-900 text-white' : 'bg-gray-800 text-red-500'}
                        `}
                    >
                        {status === ConnectionStatus.DISCONNECTED ? 'Open Secure Line' : 'Terminate'}
                    </button>
                )}
            </footer>
        </div>
    );
}
