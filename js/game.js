// script.js
// Firebase is now loaded via CDN and available as global variables

// Replace with your Firebase config from the Firebase console
const firebaseConfig = {
    apiKey: "AIzaSyAh1JG22Z-loTkPfCLkMBg5c6sLbW4m6Jw",
    authDomain: "infinite-mud.firebaseapp.com",
    projectId: "infinite-mud",
    storageBucket: "infinite-mud.firebasestorage.app",
    messagingSenderId: "40942966126",
    appId: "1:40942966126:web:efa222e9f0c844c1b45d7f",
    measurementId: "G-NGQ43DJ5CQ"
  };

// Initialize Firebase using global variables
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// Account and character management
let currentAccount = null;
let currentCharacter = null;
let accountRef = null;

// Browser storage for remembering username
const STORAGE_KEY = 'infinite_mud_username';

// Helper functions for localStorage
function saveUsername(username) {
    localStorage.setItem(STORAGE_KEY, username);
}

function getSavedUsername() {
    return localStorage.getItem(STORAGE_KEY);
}

function clearSavedUsername() {
    localStorage.removeItem(STORAGE_KEY);
}

const terrains = ['beach', 'grassland', 'desert', 'forest', 'valley', 'mountain'];
const terrainTransitions = {
    beach: ['grassland', 'forest', 'valley'],
    grassland: ['beach', 'forest', 'desert', 'valley'],
    desert: ['grassland', 'valley', 'mountain'],
    forest: ['beach', 'grassland', 'valley', 'mountain'],
    valley: ['beach', 'grassland', 'desert', 'forest', 'mountain'],
    mountain: ['desert', 'forest', 'valley']
};

const descriptionDiv = document.getElementById('description');
const sceneImage = document.getElementById('sceneImage');
const commandInput = document.getElementById('command');
const submitBtn = document.getElementById('submit');

let currentArea = {};
let player = { 
    inventory: [], 
    position: { x: 0, y: 0 },
    health: 100,
    maxHealth: 100,
    level: 1,
    experience: 0,
    experienceToNext: 100,
    gold: 0,
    name: "Adventurer"
};
let playerRef;

// Initialize the game
document.addEventListener('DOMContentLoaded', function() {
    submitBtn.addEventListener('click', handleCommand);
    
    // Add Enter key support for the command input
    commandInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            handleCommand();
        }
    });
    
    // Add event listeners for character creation
    document.getElementById('charRace').addEventListener('change', generateCharacterDescription);
    document.getElementById('charGender').addEventListener('change', generateCharacterDescription);
    document.getElementById('charName').addEventListener('input', generateCharacterDescription);
    
    // Show account modal on page load
    showAccountModal();
});

// Account Management Functions
window.showAccountModal = function() {
    const modal = new bootstrap.Modal(document.getElementById('accountModal'));
    modal.show();
    showLogin();
};

window.showLogin = function() {
    document.getElementById('loginForm').style.display = 'block';
    document.getElementById('createAccountForm').style.display = 'none';
    document.getElementById('characterSelection').style.display = 'none';
    document.getElementById('createCharacterForm').style.display = 'none';
    document.getElementById('changePasscodeForm').style.display = 'none';
    
    // Pre-fill username if saved
    const savedUsername = getSavedUsername();
    if (savedUsername) {
        document.getElementById('loginUsername').value = savedUsername;
        // Focus on the code field since username is pre-filled
        document.getElementById('loginCode').focus();
        // Show the clear username button
        document.getElementById('clearUsernameBtn').style.display = 'inline-block';
    } else {
        // Hide the clear username button if no saved username
        document.getElementById('clearUsernameBtn').style.display = 'none';
    }
};

// Function to clear saved username and refresh the form
window.clearSavedUsernameAndRefresh = function() {
    clearSavedUsername();
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginCode').value = '';
    document.getElementById('clearUsernameBtn').style.display = 'none';
    document.getElementById('loginUsername').focus();
};

window.showCreateAccount = function() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('createAccountForm').style.display = 'block';
    document.getElementById('characterSelection').style.display = 'none';
    document.getElementById('createCharacterForm').style.display = 'none';
    document.getElementById('changePasscodeForm').style.display = 'none';
};

window.showCharacterSelection = function() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('createAccountForm').style.display = 'none';
    document.getElementById('characterSelection').style.display = 'block';
    document.getElementById('createCharacterForm').style.display = 'none';
    document.getElementById('changePasscodeForm').style.display = 'none';
    loadCharacterList();
};

window.showCreateCharacter = function() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('createAccountForm').style.display = 'none';
    document.getElementById('characterSelection').style.display = 'none';
    document.getElementById('createCharacterForm').style.display = 'block';
    document.getElementById('changePasscodeForm').style.display = 'none';
    generateCharacterDescription();
};

window.showChangePasscode = function() {
    document.getElementById('loginForm').style.display = 'none';
    document.getElementById('createAccountForm').style.display = 'none';
    document.getElementById('characterSelection').style.display = 'none';
    document.getElementById('createCharacterForm').style.display = 'none';
    document.getElementById('changePasscodeForm').style.display = 'block';
    
    // Clear the form fields
    document.getElementById('currentCode').value = '';
    document.getElementById('newCode1').value = '';
    document.getElementById('newCode2').value = '';
    document.getElementById('currentCode').focus();
};

window.login = async function() {
    const username = document.getElementById('loginUsername').value.trim();
    const code = document.getElementById('loginCode').value.trim();
    
    if (!username || !code) {
        alert('Please enter both username and code');
        return;
    }
    
    if (code.length !== 4 || !/^\d+$/.test(code)) {
        alert('Code must be exactly 4 digits');
        return;
    }
    
    try {
        accountRef = db.collection('accounts').doc(username);
        const accountSnap = await accountRef.get();
        
        if (!accountSnap.exists) {
            alert('Account not found');
            return;
        }
        
        const accountData = accountSnap.data();
        if (accountData.code !== code) {
            alert('Invalid code');
            return;
        }
        
        currentAccount = { username, ...accountData };
        saveUsername(username); // Save username for future logins
        showCharacterSelection();
    } catch (error) {
        console.error('Login error:', error);
        alert('Login failed');
    }
};

window.createAccount = async function() {
    const username = document.getElementById('newUsername').value.trim();
    const code = document.getElementById('newCode').value.trim();
    
    if (!username || !code) {
        alert('Please enter both username and code');
        return;
    }
    
    if (code.length !== 4 || !/^\d+$/.test(code)) {
        alert('Code must be exactly 4 digits');
        return;
    }
    
    if (username.length < 3) {
        alert('Username must be at least 3 characters');
        return;
    }
    
    try {
        accountRef = db.collection('accounts').doc(username);
        const accountSnap = await accountRef.get();
        
        if (accountSnap.exists) {
            alert('Username already exists');
            return;
        }
        
        const newAccount = {
            username: username,
            code: code,
            characters: [],
            createdAt: new Date()
        };
        
        await accountRef.set(newAccount);
        currentAccount = newAccount;
        saveUsername(username); // Save username for future logins
        showCharacterSelection();
    } catch (error) {
        console.error('Account creation error:', error);
        alert('Account creation failed');
    }
};

window.changePasscode = async function() {
    const currentCode = document.getElementById('currentCode').value.trim();
    const newCode1 = document.getElementById('newCode1').value.trim();
    const newCode2 = document.getElementById('newCode2').value.trim();
    
    if (!currentCode || !newCode1 || !newCode2) {
        alert('Please fill in all fields');
        return;
    }
    
    if (currentCode.length !== 4 || !/^\d+$/.test(currentCode)) {
        alert('Current code must be exactly 4 digits');
        return;
    }
    
    if (newCode1.length !== 4 || !/^\d+$/.test(newCode1)) {
        alert('New code must be exactly 4 digits');
        return;
    }
    
    if (newCode1 !== newCode2) {
        alert('New codes do not match');
        return;
    }
    
    if (currentCode === newCode1) {
        alert('New code must be different from current code');
        return;
    }
    
    try {
        // Verify current code
        if (currentAccount.code !== currentCode) {
            alert('Current code is incorrect');
            return;
        }
        
        // Update the passcode
        currentAccount.code = newCode1;
        await accountRef.update({ code: newCode1 });
        
        alert('Passcode updated successfully!');
        showCharacterSelection();
    } catch (error) {
        console.error('Passcode change error:', error);
        alert('Failed to update passcode');
    }
};

window.logout = function() {
    currentAccount = null;
    currentCharacter = null;
    accountRef = null;
    clearSavedUsername(); // Clear saved username on logout
    showLogin();
};

async function loadCharacterList() {
    if (!currentAccount) return;
    
    const characterListDiv = document.getElementById('characterList');
    const characters = currentAccount.characters || [];
    
    if (characters.length === 0) {
        characterListDiv.innerHTML = '<p class="text-muted">No characters found. Create your first character!</p>';
        return;
    }
    
    characterListDiv.innerHTML = characters.map(char => `
        <div class="character-card" onclick="selectCharacter('${char.id}')">
            <div class="character-name">${char.name}</div>
            <div class="character-details">${char.gender} ${char.race} - Level ${char.level || 1}</div>
            <div class="character-description">${char.description}</div>
        </div>
    `).join('');
}

window.selectCharacter = async function(characterId) {
    const character = currentAccount.characters.find(c => c.id === characterId);
    if (!character) return;
    
    currentCharacter = character;
    
    // Initialize player data from character
    player = {
        inventory: character.inventory || [],
        position: character.position || { x: 0, y: 0 },
        health: character.health || 100,
        maxHealth: character.maxHealth || 100,
        level: character.level || 1,
        experience: character.experience || 0,
        experienceToNext: character.experienceToNext || 100,
        gold: character.gold || 0,
        name: character.name
    };
    
    // Close modal and start game
    const modal = bootstrap.Modal.getInstance(document.getElementById('accountModal'));
    modal.hide();
    
    // Load the character's current area
    await loadArea(player.position.x, player.position.y);
};

async function generateCharacterDescription() {
    const name = document.getElementById('charName').value.trim();
    const gender = document.getElementById('charGender').value;
    const race = document.getElementById('charRace').value;
    const descriptionField = document.getElementById('charDescription');
    
    if (!name) {
        descriptionField.value = 'Enter a character name to generate description...';
        return;
    }
    
    descriptionField.value = 'Generating description...';
    
    try {
        const prompt = `Generate a brief, vivid physical description for a ${gender} ${race} character named ${name} in a fantasy setting. Focus on distinctive features, build, and general appearance. Keep it under 100 words.`;
        const description = await callTextAI(prompt);
        descriptionField.value = description;
    } catch (error) {
        console.error('Error generating description:', error);
        descriptionField.value = `A ${gender} ${race} with a determined expression and adventurer's bearing.`;
    }
}

window.createCharacter = async function() {
    const name = document.getElementById('charName').value.trim();
    const gender = document.getElementById('charGender').value;
    const race = document.getElementById('charRace').value;
    const description = document.getElementById('charDescription').value.trim();
    
    if (!name || !description) {
        alert('Please fill in all fields');
        return;
    }
    
    if (currentAccount.characters.some(c => c.name.toLowerCase() === name.toLowerCase())) {
        alert('A character with this name already exists');
        return;
    }
    
    try {
        const characterId = Date.now().toString();
        const newCharacter = {
            id: characterId,
            name: name,
            gender: gender,
            race: race,
            description: description,
            level: 1,
            health: 100,
            maxHealth: 100,
            experience: 0,
            experienceToNext: 100,
            gold: 0,
            inventory: [],
            position: { x: 0, y: 0 },
            createdAt: new Date()
        };
        
        currentAccount.characters.push(newCharacter);
        await accountRef.update({ characters: currentAccount.characters });
        
        // Select the new character
        await selectCharacter(characterId);
    } catch (error) {
        console.error('Character creation error:', error);
        alert('Character creation failed');
    }
};

async function loadArea(x, y) {
    const areaRef = db.collection('areas').doc(`${x}_${y}`);
    const areaSnap = await areaRef.get();
    if (areaSnap.exists) {
        currentArea = areaSnap.data();
    } else {
        currentArea = await generateNewArea(x, y);
        await areaRef.set(currentArea);
    }
    displayArea();
}

function displayArea() {
    descriptionDiv.innerHTML = `
        ${currentArea.description}<br>
        Terrain: ${currentArea.terrain}<br>
        Buildings: ${currentArea.buildings.join(', ') || 'None'}
    `;
    sceneImage.src = currentArea.imageUrl;
    
    // Display items in the area
    displayItems();
    
    // Display NPCs in the area
    displayNPCs();
    
    // Display player inventory
    displayInventory();
    
    // Display player stats
    displayPlayerStats();
}

function displayItems() {
    const itemsContainer = document.getElementById('itemsContainer');
    if (currentArea.items && currentArea.items.length > 0) {
        itemsContainer.innerHTML = currentArea.items.map(item => `
            <div class="col-12">
                <div class="item-card">
                    <div class="item-name">${item.name}</div>
                    <div class="item-description">${item.description}</div>
                    <button class="pickup-btn" onclick="pickupItem('${item.name}')">
                        <i class="fas fa-hand-paper"></i> Pick up
                    </button>
                </div>
            </div>
        `).join('');
    } else {
        itemsContainer.innerHTML = '<div class="col-12"><div class="empty-message">No items in this area</div></div>';
    }
}

function displayNPCs() {
    const npcsContainer = document.getElementById('npcsContainer');
    if (currentArea.npcs && currentArea.npcs.length > 0) {
        npcsContainer.innerHTML = currentArea.npcs.map(npc => `
            <div class="col-12">
                <div class="npc-card">
                    <div class="npc-name">${npc.name}</div>
                    <div class="npc-description">${npc.description}</div>
                    <button class="talk-btn" onclick="talkToNPC('${npc.name}')">
                        <i class="fas fa-comments"></i> Talk
                    </button>
                </div>
            </div>
        `).join('');
    } else {
        npcsContainer.innerHTML = '<div class="col-12"><div class="empty-message">No NPCs in this area</div></div>';
    }
}

function displayInventory() {
    const inventoryContainer = document.getElementById('inventoryContainer');
    if (player.inventory && player.inventory.length > 0) {
        inventoryContainer.innerHTML = player.inventory.map(item => `
            <div class="col-md-3 col-sm-4 col-6">
                <div class="inventory-card">
                    <div class="inventory-name">${item.name}</div>
                    <div class="inventory-description">${item.description}</div>
                </div>
            </div>
        `).join('');
    } else {
        inventoryContainer.innerHTML = '<div class="col-12"><div class="empty-message">Your inventory is empty</div></div>';
    }
}

function displayPlayerStats() {
    const playerStatsContainer = document.getElementById('playerStats');
    const experiencePercent = Math.round((player.experience / player.experienceToNext) * 100);
    
    let characterInfo = '';
    if (currentCharacter) {
        characterInfo = `
        <div class="stat-item">
            <span class="stat-label">Race:</span>
            <span class="stat-value">${currentCharacter.race}</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Gender:</span>
            <span class="stat-value">${currentCharacter.gender}</span>
        </div>`;
    }
    
    playerStatsContainer.innerHTML = `
        <div class="stat-item">
            <span class="stat-label">Name:</span>
            <span class="stat-value">${player.name}</span>
        </div>
        ${characterInfo}
        <div class="stat-item">
            <span class="stat-label">Level:</span>
            <span class="stat-value level">${player.level}</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Health:</span>
            <span class="stat-value health">${player.health}/${player.maxHealth}</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Position:</span>
            <span class="stat-value position">(${player.position.x}, ${player.position.y})</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Experience:</span>
            <span class="stat-value">${player.experience}/${player.experienceToNext} (${experiencePercent}%)</span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Gold:</span>
            <span class="stat-value">${player.gold} <i class="fas fa-coins"></i></span>
        </div>
        <div class="stat-item">
            <span class="stat-label">Items:</span>
            <span class="stat-value">${player.inventory.length}</span>
        </div>
    `;
}

// Global functions for button clicks
window.pickupItem = async function(itemName) {
    const itemIndex = currentArea.items.findIndex(i => i.name === itemName);
    if (itemIndex !== -1) {
        const item = currentArea.items.splice(itemIndex, 1)[0];
        player.inventory.push(item);
        
        // Give experience and potentially gold for picking up items
        const expGain = Math.floor(Math.random() * 10) + 5; // 5-15 experience
        const goldGain = Math.floor(Math.random() * 5) + 1; // 1-5 gold
        
        player.experience += expGain;
        player.gold += goldGain;
        
        // Check for level up
        if (player.experience >= player.experienceToNext) {
            player.level += 1;
            player.experience -= player.experienceToNext;
            player.experienceToNext = Math.floor(player.experienceToNext * 1.5); // Increase XP needed for next level
            player.maxHealth += 10; // Increase max health on level up
            player.health = player.maxHealth; // Restore health on level up
            
            descriptionDiv.innerHTML += `<br><span class="text-success"><i class="fas fa-star"></i> Level up! You are now level ${player.level}!</span>`;
        }
        
        await updateAreaAndPlayer();
        await saveCharacterProgress();
        displayArea(); // Refresh all displays
        descriptionDiv.innerHTML += `<br><span class="text-success"><i class="fas fa-check"></i> Picked up ${item.name}. +${expGain} XP, +${goldGain} gold.</span>`;
    }
};

window.talkToNPC = function(npcName) {
    const npc = currentArea.npcs.find(n => n.name === npcName);
    if (npc) {
        const message = prompt(`What would you like to say to ${npc.name}?`);
        if (message) {
            handleNPCDialog(npc, message);
        }
    }
};

async function handleNPCDialog(npc, message) {
    npc.conversation.push({ role: 'player', content: message });
    const dialogPrompt = `Generate response from NPC ${npc.name} (${npc.description}) to player. Carry the story forward.
Conversation history: ${npc.conversation.map(h => `${h.role}: ${h.content}`).join('\n')}
NPC response:`;
    try {
        const response = await callTextAI(dialogPrompt);
        npc.conversation.push({ role: 'npc', content: response });
        
        // Give experience for talking to NPCs
        const expGain = Math.floor(Math.random() * 3) + 2; // 2-5 experience
        player.experience += expGain;
        
        // Check for level up
        if (player.experience >= player.experienceToNext) {
            player.level += 1;
            player.experience -= player.experienceToNext;
            player.experienceToNext = Math.floor(player.experienceToNext * 1.5);
            player.maxHealth += 10;
            player.health = player.maxHealth;
            
            descriptionDiv.innerHTML += `<br><span class="text-success"><i class="fas fa-star"></i> Level up! You are now level ${player.level}!</span>`;
        }
        
        await updateAreaAndPlayer();
        await saveCharacterProgress();
        displayArea(); // Refresh displays to show updated stats
        descriptionDiv.innerHTML += `<br><strong>You:</strong> ${message}<br><strong>${npc.name}:</strong> ${response}<br><span class="text-info"><i class="fas fa-comments"></i> +${expGain} XP for conversation.</span>`;
    } catch (error) {
        console.error('Error in NPC dialog:', error);
        descriptionDiv.innerHTML += `<br><span class="text-danger">Error: Could not get response from ${npc.name}</span>`;
    }
}

async function generateNewArea(x, y) {
    const adjacent = await getAdjacentTerrains(x, y);
    const terrain = chooseTerrain(adjacent);
    const prompt = `Generate a fantasy scene for a ${terrain} area adjacent to: ${JSON.stringify(adjacent)}. 
The landscape should make sense geographically (e.g., deserts near grasslands, mountains near valleys). 
Include varied buildings like shops, inns, taverns, town halls, cottages if appropriate. 
Include items to pick up and NPCs that can carry the story forward via dialog.
Output as JSON: {
    "description": "full vivid description of the scene",
    "terrain": "${terrain}",
    "buildings": ["array of building types"],
    "items": [{"name": "item name", "description": "item desc"}],
    "npcs": [{"name": "npc name", "description": "npc desc", "initialDialog": "starting line", "conversation": []}]
}`;
    const rawResponse = await callTextAI(prompt);
    let generated;
    try {
        generated = JSON.parse(rawResponse);
    } catch (e) {
        console.error("AI response not JSON:", rawResponse);
        generated = {
            description: "Fallback description: A mysterious area.",
            terrain: terrain,
            buildings: [],
            items: [],
            npcs: []
        };
    }
    const imagePrompt = `Fantasy MUD game scene: ${generated.description.substring(0, 200)} in a ${terrain} landscape.`;
    const imageBase64 = await callImageAI(imagePrompt);
    const imageRef = storage.ref(`images/${x}_${y}.png`);
    const blob = base64ToBlob(imageBase64, 'image/png');
    await imageRef.put(blob);
    const imageUrl = await imageRef.getDownloadURL();
    return { ...generated, imageUrl };
}

async function getAdjacentTerrains(x, y) {
    const adj = {};
    const dirs = {
        north: { x, y: y + 1 },
        south: { x, y: y - 1 },
        east: { x: x + 1, y },
        west: { x: x - 1, y }
    };
    for (const dir in dirs) {
        const pos = dirs[dir];
        const areaRef = db.collection('areas').doc(`${pos.x}_${pos.y}`);
        const snap = await areaRef.get();
        if (snap.exists) {
            adj[dir] = snap.data().terrain;
        }
    }
    return adj;
}

function chooseTerrain(adjacent) {
    let possible = new Set(terrains);
    for (const dir in adjacent) {
        const adjTerrain = adjacent[dir];
        if (terrainTransitions[adjTerrain]) {
            const trans = new Set(terrainTransitions[adjTerrain]);
            possible = new Set([...possible].filter(t => trans.has(t)));
        }
    }
    if (possible.size === 0) {
        possible = new Set(terrains);
    }
    return Array.from(possible)[Math.floor(Math.random() * possible.size)];
}

async function callTextAI(prompt) {
    // Use xAI API for text generation. See https://x.ai/api for details on endpoints, models, and pricing.
    // This is an example assuming a Chat Completions endpoint similar to OpenAI's structure.
    // Replace with actual implementation and your API key.
    const response = await fetch('https://api.x.ai/v1/chat/completions', { // Confirm endpoint at https://x.ai/api
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer YOUR_XAI_API_KEY'
        },
        body: JSON.stringify({
            model: 'grok-beta', // Use appropriate model name from xAI docs
            messages: [{ role: 'user', content: prompt }]
        })
    });
    if (!response.ok) {
        throw new Error('AI API error');
    }
    const data = await response.json();
    return data.choices[0].message.content;
}

async function callImageAI(prompt) {
    // xAI does not currently provide a native image generation API (as of knowledge update).
    // Use a third-party service like OpenAI's DALL-E for image generation.
    // Alternatively, integrate with other APIs like Stability AI or Replicate (for Flux/S DXL).
    // This example uses OpenAI. Replace with your preferred service.
    const response = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer YOUR_OPENAI_API_KEY'
        },
        body: JSON.stringify({
            prompt: prompt,
            n: 1,
            size: "512x512",
            response_format: "b64_json"
        })
    });
    if (!response.ok) {
        throw new Error('Image API error');
    }
    const data = await response.json();
    return data.data[0].b64_json; // Base64 image data
}

function base64ToBlob(base64, mime) {
    const byteChars = atob(base64);
    const byteNums = new Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) {
        byteNums[i] = byteChars.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNums);
    return new Blob([byteArray], { type: mime });
}

async function handleCommand() {
    const message = commandInput.value.trim();
    commandInput.value = '';
    
    if (!message) {
        return; // Don't do anything if no message
    }
    
    // Add the player's message to the description
    descriptionDiv.innerHTML += `<br><span class="text-primary"><strong>You say out loud:</strong> "${message}"</span>`;
    
    // Check if any NPCs in the area might respond to what was said
    if (currentArea.npcs && currentArea.npcs.length > 0) {
        // Find NPCs that might be interested in the conversation
        const nearbyNPCs = currentArea.npcs.filter(npc => 
            npc.name && npc.description
        );
        
        if (nearbyNPCs.length > 0) {
            // Randomly select an NPC to potentially respond
            const randomNPC = nearbyNPCs[Math.floor(Math.random() * nearbyNPCs.length)];
            
            // 50% chance an NPC will respond to what was said
            if (Math.random() < 0.5) {
                try {
                    const responsePrompt = `NPC ${randomNPC.name} (${randomNPC.description}) overhears someone say: "${message}". 
Generate a brief, natural response from this NPC. Keep it under 50 words and make it feel like they're responding to what was said.`;
                    
                    const response = await callTextAI(responsePrompt);
                    
                    // Add the NPC's response to the conversation
                    if (!randomNPC.conversation) {
                        randomNPC.conversation = [];
                    }
                    randomNPC.conversation.push({ role: 'player', content: message });
                    randomNPC.conversation.push({ role: 'npc', content: response });
                    
                    // Give a small amount of experience for the interaction
                    const expGain = Math.floor(Math.random() * 2) + 1; // 1-2 experience
                    player.experience += expGain;
                    
                    // Check for level up
                    if (player.experience >= player.experienceToNext) {
                        player.level += 1;
                        player.experience -= player.experienceToNext;
                        player.experienceToNext = Math.floor(player.experienceToNext * 1.5);
                        player.maxHealth += 10;
                        player.health = player.maxHealth;
                        
                        descriptionDiv.innerHTML += `<br><span class="text-success"><i class="fas fa-star"></i> Level up! You are now level ${player.level}!</span>`;
                    }
                    
                    await updateAreaAndPlayer();
                    await saveCharacterProgress();
                    displayArea(); // Refresh displays to show updated stats
                    
                    descriptionDiv.innerHTML += `<br><span class="text-success"><strong>${randomNPC.name} responds:</strong> "${response}" <span class="text-info">(+${expGain} XP)</span></span>`;
                } catch (error) {
                    console.error('Error generating NPC response:', error);
                    // Don't show error to user, just continue
                }
            }
        }
    }
}

async function updateAreaAndPlayer() {
    const areaRef = db.collection('areas').doc(`${player.position.x}_${player.position.y}`);
    await areaRef.set(currentArea);
    
    // Update character data in account
    if (currentCharacter && currentAccount) {
        const characterIndex = currentAccount.characters.findIndex(c => c.id === currentCharacter.id);
        if (characterIndex !== -1) {
            currentAccount.characters[characterIndex] = {
                ...currentCharacter,
                inventory: player.inventory,
                position: player.position,
                health: player.health,
                maxHealth: player.maxHealth,
                level: player.level,
                experience: player.experience,
                experienceToNext: player.experienceToNext,
                gold: player.gold
            };
            currentCharacter = currentAccount.characters[characterIndex];
            await accountRef.update({ characters: currentAccount.characters });
        }
    }
}

async function saveCharacterProgress() {
    if (currentCharacter && currentAccount) {
        const characterIndex = currentAccount.characters.findIndex(c => c.id === currentCharacter.id);
        if (characterIndex !== -1) {
            currentAccount.characters[characterIndex] = {
                ...currentCharacter,
                inventory: player.inventory,
                position: player.position,
                health: player.health,
                maxHealth: player.maxHealth,
                level: player.level,
                experience: player.experience,
                experienceToNext: player.experienceToNext,
                gold: player.gold
            };
            currentCharacter = currentAccount.characters[characterIndex];
            await accountRef.update({ characters: currentAccount.characters });
        }
    }
}