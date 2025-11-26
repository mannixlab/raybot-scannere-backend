
// --- IndexedDB Service ---

import { AgentProfile, MissionCategory, MissionSubcategory, Mission, MissionStatus, P2PMessage } from '../types';

const DB_NAME = 'ResistanceDB';
const DB_VERSION = 8; // Incremented for messages store
const AGENTS_STORE = 'agents';
const SONGS_STORE = 'songs';
const CHALLENGES_STORE = 'challenges';
const MESSAGES_STORE = 'messages';

export interface Song {
    id: string;
    title: string;
    artist: string;
    album?: string;
    duration: number; // in seconds
    acrId?: string;
    audioData?: Blob;
    audioUrl?: string;
}

export interface ChallengeConfig {
    id: string;
    songId: string;
    minute: number;
    category: MissionCategory;
    subcategory: MissionSubcategory;
    clueText: string;
}

let db: IDBDatabase;

function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (db) {
            return resolve(db);
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const dbInstance = (event.target as IDBOpenDBRequest).result;
            if (!dbInstance.objectStoreNames.contains(AGENTS_STORE)) {
                dbInstance.createObjectStore(AGENTS_STORE, { keyPath: 'id' });
            }
            if (!dbInstance.objectStoreNames.contains(SONGS_STORE)) {
                dbInstance.createObjectStore(SONGS_STORE, { keyPath: 'id' });
            }
            if (!dbInstance.objectStoreNames.contains(CHALLENGES_STORE)) {
                const challengeStore = dbInstance.createObjectStore(CHALLENGES_STORE, { keyPath: 'id' });
                challengeStore.createIndex('songId', 'songId', { unique: false });
            }
            if (!dbInstance.objectStoreNames.contains(MESSAGES_STORE)) {
                const msgStore = dbInstance.createObjectStore(MESSAGES_STORE, { keyPath: 'id' });
                msgStore.createIndex('toId', 'toId', { unique: false });
                msgStore.createIndex('fromId', 'fromId', { unique: false });
            }
        };

        request.onsuccess = (event) => {
            db = (event.target as IDBOpenDBRequest).result;
            resolve(db);
        };

        request.onerror = (event) => {
            console.error('IndexedDB error:', (event.target as IDBOpenDBRequest).error);
            reject('Error opening database');
        };
    });
}

// ====================================================================================
// AGENT PROFILE FUNCTIONS
// ====================================================================================

export async function getAllAgents(): Promise<AgentProfile[]> {
    try {
        const db = await openDB();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(AGENTS_STORE, 'readonly');
            const store = transaction.objectStore(AGENTS_STORE);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => {
                console.error("Failed to get all agents:", request.error);
                reject(request.error);
            };
        });
    } catch (e) {
        console.error("Database open failed in getAllAgents:", e);
        return [];
    }
}

export async function getAgentByName(name: string): Promise<AgentProfile | undefined> {
    try {
        const allAgents = await getAllAgents();
        const normalizedSearch = name.trim().toLowerCase();
        return allAgents.find(agent => agent.name.trim().toLowerCase() === normalizedSearch);
    } catch (e) {
        console.error("Error in getAgentByName:", e);
        return undefined;
    }
}

export async function addAgent(agent: AgentProfile): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(AGENTS_STORE, 'readwrite');
        const store = transaction.objectStore(AGENTS_STORE);
        const request = store.add(agent);

        transaction.oncomplete = () => resolve();
        transaction.onerror = (event) => reject(transaction.error);
    });
}

export async function updateAgent(agent: AgentProfile): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(AGENTS_STORE, 'readwrite');
        const store = transaction.objectStore(AGENTS_STORE);
        const request = store.put(agent);

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

// ====================================================================================
// MESSAGING FUNCTIONS
// ====================================================================================

export async function sendP2PMessage(msg: P2PMessage): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(MESSAGES_STORE, 'readwrite');
        const store = transaction.objectStore(MESSAGES_STORE);
        const request = store.add(msg);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

export async function getMessagesForAgent(agentId: string): Promise<P2PMessage[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(MESSAGES_STORE, 'readonly');
        const store = transaction.objectStore(MESSAGES_STORE);
        const index = store.index('toId');
        const request = index.getAll(agentId);
        request.onsuccess = () => {
            // Sort by timestamp desc
            const msgs = request.result as P2PMessage[];
            resolve(msgs.sort((a, b) => b.timestamp - a.timestamp));
        };
        request.onerror = () => reject(request.error);
    });
}

export async function markMessageAsRead(messageId: string): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(MESSAGES_STORE, 'readwrite');
        const store = transaction.objectStore(MESSAGES_STORE);
        const request = store.get(messageId);

        request.onsuccess = () => {
            const msg = request.result as P2PMessage;
            if (msg) {
                msg.read = true;
                store.put(msg);
            }
        };
        
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

// ====================================================================================
// SONG FUNCTIONS
// ====================================================================================

export async function getAllSongs(): Promise<Song[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(SONGS_STORE, 'readonly');
        const store = transaction.objectStore(SONGS_STORE);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function addSong(song: Song): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(SONGS_STORE, 'readwrite');
        const store = transaction.objectStore(SONGS_STORE);
        const request = store.add(song);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

export async function updateSong(song: Song): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(SONGS_STORE, 'readwrite');
        const store = transaction.objectStore(SONGS_STORE);
        const request = store.put(song);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

export async function deleteSong(songId: string): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(SONGS_STORE, 'readwrite');
        const store = transaction.objectStore(SONGS_STORE);
        const request = store.delete(songId);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

// ====================================================================================
// CHALLENGE FUNCTIONS
// ====================================================================================

export async function saveChallengeConfig(config: ChallengeConfig): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(CHALLENGES_STORE, 'readwrite');
        const store = transaction.objectStore(CHALLENGES_STORE);
        const request = store.put(config);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
    });
}

export async function getChallengeConfigsForSong(songId: string): Promise<ChallengeConfig[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(CHALLENGES_STORE, 'readonly');
        const store = transaction.objectStore(CHALLENGES_STORE);
        const index = store.index('songId');
        const request = index.getAll(songId);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// ====================================================================================
// GAME CONTENT DATA
// ====================================================================================

export const MASTER_CHALLENGES: Record<string, Record<string, {title: string, desc: string, points: number}[]>> = {
    [MissionCategory.ACTION]: {
        [MissionSubcategory.HOMO_TRANSphobia]: [
            { title: "Support Local Center", desc: "Volunteer 2 hours at an LGBTQ+ community center.", points: 80 },
            { title: "Attend Pride", desc: "Attend a Pride parade or LGBTQ+ event in your community.", points: 60 },
            { title: "Donate to Trevor Project", desc: "Donate $5 (or time) to The Trevor Project or similar LGBTQ+ youth org.", points: 70 },
            { title: "Advocacy Call", desc: "Call your rep to advocate for anti-discrimination legislation.", points: 90 },
            { title: "Shop Queer-Owned", desc: "Buy a product or service from an LGBTQ+ owned business.", points: 50 },
            { title: "Pronoun Practice", desc: "Add your pronouns to your email signature and social bios.", points: 30 }
        ],
        [MissionSubcategory.RACISM]: [
             { title: "Protest Participation", desc: "Join a peaceful protest or demonstration against racial injustice.", points: 100 },
             { title: "Volunteer for Justice", desc: "Volunteer at a racial justice org (NAACP, BLM, Urban League).", points: 80 },
             { title: "Financial Support", desc: "Donate to a bail fund or racial justice charity.", points: 70 },
             { title: "Shop Black-Owned", desc: "Purchase a meal or item from a Black-owned business today.", points: 50 },
             { title: "Legislative Action", desc: "Write a letter to your mayor regarding local policing policies.", points: 90 },
             { title: "Intervene Safely", desc: "Take a bystander intervention training course online.", points: 60 }
        ],
        [MissionSubcategory.LOVE_HUMAN_RELATIONSHIPS]: [
             { title: "Shelter Volunteer", desc: "Volunteer at a domestic violence shelter.", points: 80 },
             { title: "Relationship Workshop", desc: "Attend a webinar or workshop on healthy relationship dynamics.", points: 60 },
             { title: "Reproductive Rights", desc: "Volunteer as a clinic escort or support Planned Parenthood.", points: 70 },
             { title: "Consent Education", desc: "Read a guide on consent and share it with a friend.", points: 40 },
             { title: "Reconnect", desc: "Call a family member or friend you haven't spoken to in 6 months.", points: 50 },
             { title: "Kindness Act", desc: "Perform a random act of kindness for a stranger today.", points: 30 }
        ],
        [MissionSubcategory.SEXISM]: [
             { title: "Women's Org Volunteer", desc: "Volunteer at a women's rights organization.", points: 80 },
             { title: "Equality Workshop", desc: "Attend a workshop on gender equality and women's empowerment.", points: 60 },
             { title: "Support Women Biz", desc: "Buy from a woman-owned local business.", points: 50 },
             { title: "Pay Equity Action", desc: "Contact representatives to advocate for stronger equal pay laws.", points: 80 },
             { title: "Mentorship", desc: "Offer 1 hour of mentorship to a woman entering your field.", points: 90 },
             { title: "Call Out Bias", desc: "Politely correct a sexist comment or joke you hear today.", points: 70 }
        ],
        [MissionSubcategory.THE_THREAT_OF_AI]: [
             { title: "Privacy Workshop", desc: "Attend a workshop (or watch a video) on digital privacy.", points: 50 },
             { title: "Data Legislation", desc: "Write to your rep demanding stronger data privacy rights.", points: 80 },
             { title: "Digital Rights Support", desc: "Donate to the Electronic Frontier Foundation (EFF).", points: 70 },
             { title: "Algorithm Audit", desc: "Check your social media ad settings and limit tracking.", points: 40 },
             { title: "Analog Hour", desc: "Turn off all AI-driven devices/screens for 1 hour and create something manually.", points: 60 },
             { title: "Face-to-Face", desc: "Have a conversation in person that you would normally have over text/AI.", points: 50 }
        ]
    },
    [MissionCategory.KNOW]: {
        [MissionSubcategory.RACISM]: [
             { title: "Slavery Origins", desc: "Research and summarize the main economic causes of slavery in the US.", points: 40 },
             { title: "Reconstruction Era", desc: "Learn about the goals and failures of the Reconstruction era (1865-1877).", points: 40 },
             { title: "Jim Crow Laws", desc: "List 3 specific Jim Crow laws and how they impacted daily life.", points: 30 },
             { title: "Brown v. Board", desc: "Explain the significance of the 1954 Brown v. Board decision.", points: 50 },
             { title: "Civil Rights Act", desc: "What were the key provisions of the Civil Rights Act of 1964?", points: 40 },
             { title: "Redlining Research", desc: "Research 'Redlining' in your specific city and how it affects housing today.", points: 60 }
        ],
        [MissionSubcategory.HOMO_TRANSphobia]: [
             { title: "Stonewall History", desc: "Who threw the first brick? Research the start of the Stonewall Riots.", points: 40 },
             { title: "Acronym Study", desc: "Define every letter in the full LGBTQIA+ acronym.", points: 20 },
             { title: "Marriage Equality", desc: "What year was Obergefell v. Hodges decided and what did it do?", points: 35 },
             { title: "Policy History", desc: "Research the history and repeal of 'Don't Ask, Don't Tell'.", points: 45 },
             { title: "Trans Icons", desc: "Write a brief bio of Marsha P. Johnson or Sylvia Rivera.", points: 50 }
        ],
        [MissionSubcategory.SEXISM]: [
             { title: "Suffrage History", desc: "What year was the 19th Amendment ratified and who was left out?", points: 40 },
             { title: "The Glass Ceiling", desc: "Define the 'Glass Ceiling' and find current statistics on women CEOs.", points: 30 },
             { title: "Title IX", desc: "Explain how Title IX changed education and sports for women.", points: 40 },
             { title: "Roe v. Wade", desc: "Research the history and current status of reproductive rights in your area.", points: 50 },
             { title: "Feminist Waves", desc: "What are the differences between the 1st, 2nd, and 3rd waves of feminism?", points: 45 }
        ],
        [MissionSubcategory.LOVE_HUMAN_RELATIONSHIPS]: [
             { title: "Love Languages", desc: "Take a quiz to find your Love Language and research what it means.", points: 30 },
             { title: "Attachment Theory", desc: "Research the 4 attachment styles. Which one resonates with you?", points: 40 },
             { title: "Conflict Resolution", desc: "Learn the 'I' statement technique for resolving conflict.", points: 35 },
             { title: "Active Listening", desc: "What are the key components of Active Listening?", points: 30 },
             { title: "Empathy Science", desc: "Read an article about the neuroscience of empathy.", points: 45 }
        ],
        [MissionSubcategory.THE_THREAT_OF_AI]: [
             { title: "Turing Test", desc: "What is the Turing Test and has it truly been passed?", points: 40 },
             { title: "Algorithmic Bias", desc: "Find an example of how AI facial recognition has shown racial bias.", points: 50 },
             { title: "Deepfakes", desc: "Research what Deepfakes are and the dangers they pose to democracy.", points: 45 },
             { title: "Automation Impact", desc: "Which 5 jobs are most at risk from AI automation in the next decade?", points: 40 },
             { title: "Singularity", desc: "Define 'The Singularity' in the context of AI development.", points: 30 }
        ]
    },
    [MissionCategory.SHARE]: {
        [MissionSubcategory.RACISM]: [
            { title: "Personal Story", desc: "Share a personal story (yours or a friends, with permission) about inequality.", points: 40 },
            { title: "Amplify Voices", desc: "Share a video/article by a BIPOC creator about racial justice.", points: 30 },
            { title: "Quote Share", desc: "Create a graphic with a quote from a Civil Rights leader and post it.", points: 20 },
            { title: "Justice Meme", desc: "Create and share a meme that highlights a racial double standard.", points: 35 },
            { title: "Music for Change", desc: "Share a song (like 'Some Justice Opportunity') and explain its meaning.", points: 30 }
        ],
        [MissionSubcategory.SEXISM]: [
            { title: "Wage Gap Stats", desc: "Post a graphic showing the current gender wage gap statistics.", points: 30 },
            { title: "Role Model", desc: "Post a photo of a woman who inspires you and explain why.", points: 35 },
            { title: "Challenge Stereotypes", desc: "Share a story about a time you defied a gender stereotype.", points: 40 },
            { title: "Support Her", desc: "Shout out a local woman-owned business on your feed.", points: 25 },
            { title: "Resource Share", desc: "Share a hotline number for domestic violence support.", points: 45 }
        ],
        [MissionSubcategory.HOMO_TRANSphobia]: [
            { title: "Allyship Post", desc: "Post a message declaring your safe space/allyship for LGBTQ+ friends.", points: 30 },
            { title: "History Share", desc: "Share a fact about LGBTQ+ history that isn't taught in schools.", points: 35 },
            { title: "Flag Pride", desc: "Post a picture of the Progress Pride flag and explain its colors.", points: 25 },
            { title: "Pronoun Education", desc: "Share a post explaining why pronouns matter.", points: 30 },
            { title: "Artist Spotlight", desc: "Share art or music by a queer creator.", points: 30 }
        ],
        [MissionSubcategory.THE_THREAT_OF_AI]: [
            { title: "Human Art", desc: "Post a piece of human-made art with the tag #HumanMade.", points: 30 },
            { title: "AI Awareness", desc: "Share an article about the dangers of unchecked AI surveillance.", points: 35 },
            { title: "Real Connection", desc: "Post a photo of you hanging out with friends phone-free.", points: 40 },
            { title: "Verification", desc: "Share a tip on how to spot AI-generated fake news images.", points: 45 },
            { title: "Tech Balance", desc: "Share your commitment to a 'digital detox' weekend.", points: 30 }
        ],
        [MissionSubcategory.LOVE_HUMAN_RELATIONSHIPS]: [
            { title: "Appreciation Post", desc: "Publicly thank someone who has supported you mentally/emotionally.", points: 35 },
            { title: "Self-Love", desc: "Post 3 things you love about yourself. #SelfLove", points: 40 },
            { title: "Community Love", desc: "Share a photo of your favorite community gathering place.", points: 30 },
            { title: "Kindness Challenge", desc: "Challenge 3 friends to do a random act of kindness.", points: 35 },
            { title: "Mental Health", desc: "Share a resource for mental health support.", points: 40 }
        ]
    },
    [MissionCategory.ALTERNATIVE]: {
        [MissionSubcategory.RACISM]: [
            { title: "Justice Dance", desc: "Create a TikTok dance to 'Some Justice Opportunity' with hashtag #justiceforall.", points: 50 },
            { title: "Dramatic Reading", desc: "Record a dramatic reading of a speech by MLK or Malcolm X.", points: 60 },
            { title: "Protest Art", desc: "Draw or paint a poster for a hypothetical protest.", points: 55 },
            { title: "Spoken Word", desc: "Write and perform a 1-minute spoken word piece about equality.", points: 70 },
            { title: "Voting PSA", desc: "Create a short skit about why voting matters.", points: 60 }
        ],
        [MissionSubcategory.SEXISM]: [
            { title: "Empowerment Playlist", desc: "Curate a playlist of 10 feminist anthems and design the cover art.", points: 45 },
            { title: "Herstory Collage", desc: "Create a digital collage of 5 women who changed history.", points: 50 },
            { title: "Rewrite the Script", desc: "Take a sexist movie scene and rewrite it to be empowering.", points: 60 },
            { title: "Costume Challenge", desc: "Dress up as a famous woman from history and act out a quote.", points: 55 },
            { title: "Song Parody", desc: "Write new lyrics to a popular song highlighting gender issues.", points: 65 }
        ],
        [MissionSubcategory.HOMO_TRANSphobia]: [
            { title: "Pride Flag Design", desc: "Design a new flag representing diversity and inclusion.", points: 50 },
            { title: "Drag Persona", desc: "Design a makeup look or outfit for a drag persona.", points: 60 },
            { title: "Vogue Challenge", desc: "Learn and perform a Vogue dance routine.", points: 55 },
            { title: "Queer Cinema", desc: "Watch a queer film and record a 1-minute video review.", points: 45 },
            { title: "Fashion Statement", desc: "Create an outfit that breaks gender norms and model it.", points: 60 }
        ],
        [MissionSubcategory.THE_THREAT_OF_AI]: [
            { title: "Robot Drawing", desc: "Draw a picture of a robot offering a flower to a human.", points: 40 },
            { title: "Analog Letter", desc: "Handwrite a letter to a friend (no digital text!) and photograph it.", points: 50 },
            { title: "Nature Walk", desc: "Go for a walk without your phone. Draw what you saw afterwards.", points: 45 },
            { title: "Human Verification", desc: "Create a video proving you are human (be creative/funny).", points: 55 },
            { title: "Glitch Art", desc: "Create a piece of art that represents 'The Corruption' of files.", points: 50 }
        ],
        [MissionSubcategory.LOVE_HUMAN_RELATIONSHIPS]: [
            { title: "Heart Art", desc: "Find a heart shape in nature (rock, leaf) or create one from natural objects.", points: 40 },
            { title: "Poem of Connection", desc: "Write a haiku about human connection.", points: 35 },
            { title: "Cook with Love", desc: "Cook a meal from scratch for someone and document the process.", points: 60 },
            { title: "Handmade Gift", desc: "Make a small gift (origami, drawing) and give it to a stranger.", points: 55 },
            { title: "Friendship Bracelet", desc: "Weave a bracelet and mail it to a distant friend.", points: 50 }
        ]
    }
};

export const getChallengeFromMasterDB = (minute: number, category: MissionCategory, subcategory: MissionSubcategory) => {
    const categoryGroup = MASTER_CHALLENGES[category];
    if (categoryGroup) {
        const subcategoryGroup = categoryGroup[subcategory];
        if (subcategoryGroup) {
            const index = (minute - 1) % subcategoryGroup.length;
            return subcategoryGroup[index];
        }
    }
    
    return {
        title: `${category} Directive`,
        desc: `Take a specific action regarding ${subcategory} and document it.`,
        points: 50
    };
};

export const getRandomChallenge = (category: MissionCategory, subcategory: MissionSubcategory) => {
    const categoryGroup = MASTER_CHALLENGES[category];
    if (categoryGroup) {
        const subcategoryGroup = categoryGroup[subcategory];
        if (subcategoryGroup && subcategoryGroup.length > 0) {
            const randomIndex = Math.floor(Math.random() * subcategoryGroup.length);
            return subcategoryGroup[randomIndex];
        }
    }
    if (categoryGroup) {
        const allSubCats = Object.values(categoryGroup);
        const flatList = allSubCats.flat();
        if (flatList.length > 0) {
            const randomFallback = flatList[Math.floor(Math.random() * flatList.length)];
            return {
                ...randomFallback,
                title: `[REDIRECT] ${randomFallback.title}`,
                desc: `(Target intel unavailable, rerouting): ${randomFallback.desc}`
            };
        }
    }
    return {
        title: "General Directive",
        desc: `Perform a positive action related to ${subcategory}.`,
        points: 50
    };
};

export const generateRandomMissionObject = (): Mission => {
    const categories = Object.values(MissionCategory);
    const subcategories = Object.values(MissionSubcategory);
    
    const randomCat = categories[Math.floor(Math.random() * categories.length)];
    const randomSub = subcategories[Math.floor(Math.random() * subcategories.length)];
    
    const challenge = getRandomChallenge(randomCat, randomSub);
    
    return {
        id: `M-AUTO-${Date.now()}-${Math.floor(Math.random()*1000)}`,
        title: challenge.title,
        description: challenge.desc,
        points: challenge.points,
        status: MissionStatus.ASSIGNED,
        category: randomCat,
        subcategory: randomSub,
        issue: randomSub
    };
};
