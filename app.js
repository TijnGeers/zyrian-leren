// ===== ZYRIAN LEREN - APP LOGICA =====

// ===== STATE =====
const STORAGE_KEY = 'zyrian-leren-progress';
const EXERCISES_PER_LESSON = 10;

let state = {
  xp: 0,
  streak: 0,
  lastActiveDate: null,
  completedLessons: {},  // { lessonId: { score, stars, attempts } }
  wordsMastered: 0,
  currentTab: 'home',
};

// Lesson session state
let session = {
  lessonId: null,
  exercises: [],
  currentIndex: 0,
  correctCount: 0,
  totalCount: 0,
  selectedAnswer: null,
  answered: false,
  matchState: null,
  startTime: null,
};

// ===== PERSISTENCE =====
function loadProgress() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      state = { ...state, ...parsed };
    }
  } catch (e) {
    console.warn('Could not load progress:', e);
  }
  updateStreak();
  updateUI();
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Could not save progress:', e);
  }
}

function updateStreak() {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86400000).toDateString();
  
  if (state.lastActiveDate === today) {
    return;
  } else if (state.lastActiveDate === yesterday) {
    // Streak continues - will be incremented when user completes a lesson
  } else if (state.lastActiveDate && state.lastActiveDate !== today) {
    // Streak broken
    state.streak = 0;
  }
}

function markActiveToday() {
  const today = new Date().toDateString();
  if (state.lastActiveDate !== today) {
    state.streak++;
    state.lastActiveDate = today;
    saveProgress();
  }
}

// ===== UI UPDATES =====
function updateUI() {
  document.getElementById('streak-display').textContent = state.streak;
  document.getElementById('xp-display').textContent = state.xp;
  
  // Profile
  document.getElementById('profile-streak').textContent = state.streak;
  document.getElementById('profile-xp').textContent = state.xp;
  document.getElementById('profile-lessons').textContent = Object.keys(state.completedLessons).length;
  document.getElementById('profile-words').textContent = state.wordsMastered;
  
  // Level
  const level = Math.floor(state.xp / 100) + 1;
  document.getElementById('profile-level').textContent = `Niveau ${level}`;
  
  renderLessonPath();
}

function renderLessonPath() {
  const container = document.getElementById('lesson-path');
  container.innerHTML = '';
  
  LESSEN.forEach((les, idx) => {
    const row = document.createElement('div');
    row.className = 'lesson-row';
    
    // Determine status
    const isCompleted = state.completedLessons[les.id];
    const prevCompleted = idx === 0 || state.completedLessons[LESSEN[idx - 1].id];
    const isAvailable = prevCompleted && !isCompleted;
    const isPerfect = isCompleted && isCompleted.stars === 3;
    
    let statusClass = 'locked';
    if (isPerfect) statusClass = 'perfect';
    else if (isCompleted) statusClass = 'completed';
    else if (isAvailable) statusClass = 'available';
    
    // Node
    const node = document.createElement('div');
    node.className = `lesson-node ${statusClass}`;
    node.textContent = les.emoji;
    node.title = les.titel;
    
    if (statusClass !== 'locked') {
      node.onclick = () => startLesson(les.id);
    }
    
    // Crown for perfect
    if (isPerfect) {
      const crown = document.createElement('span');
      crown.className = 'lesson-crown';
      crown.textContent = '👑';
      node.appendChild(crown);
    }
    
    // Stars for completed
    if (isCompleted) {
      const stars = document.createElement('div');
      stars.className = 'lesson-stars';
      for (let i = 0; i < 3; i++) {
        const star = document.createElement('span');
        star.className = 'lesson-star';
        star.textContent = i < isCompleted.stars ? '⭐' : '☆';
        stars.appendChild(star);
      }
      node.appendChild(stars);
    }
    
    row.appendChild(node);
    
    // Info text
    const info = document.createElement('div');
    info.className = 'lesson-info';
    const title = document.createElement('div');
    title.className = 'lesson-title';
    title.textContent = les.titel;
    info.appendChild(title);
    
    if (isCompleted) {
      const prog = document.createElement('div');
      prog.className = 'lesson-progress-text';
      prog.textContent = `Score: ${isCompleted.score}%`;
      info.appendChild(prog);
    }
    
    row.appendChild(info);
    container.appendChild(row);
    
    // Connector line
    if (idx < LESSEN.length - 1) {
      const connector = document.createElement('div');
      connector.className = `lesson-connector ${isCompleted ? 'active' : ''}`;
      container.appendChild(connector);
    }
  });
}

// ===== NAVIGATION =====
function switchTab(tab) {
  state.currentTab = tab;
  
  // Hide all screens
  document.getElementById('home-screen').style.display = 'none';
  document.getElementById('lesson-screen').classList.remove('active');
  document.getElementById('lesson-complete').classList.remove('active');
  document.getElementById('profile-screen').classList.remove('active');
  document.getElementById('woordenboek-screen').classList.remove('active');
  
  // Remove active from nav items
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  
  // Show selected
  switch (tab) {
    case 'home':
      document.getElementById('home-screen').style.display = 'block';
      document.getElementById('nav-home').classList.add('active');
      break;
    case 'woordenboek':
      document.getElementById('woordenboek-screen').classList.add('active');
      document.getElementById('nav-woordenboek').classList.add('active');
      renderWoordenboek();
      break;
    case 'profile':
      document.getElementById('profile-screen').classList.add('active');
      document.getElementById('nav-profile').classList.add('active');
      break;
  }
  
  updateUI();
}

function showHome() {
  hideFeedback();
  switchTab('home');
}

// ===== LESSON ENGINE =====
function startLesson(lessonId) {
  const les = LESSEN.find(l => l.id === lessonId);
  if (!les) return;
  
  session = {
    lessonId,
    exercises: generateExercises(les),
    currentIndex: 0,
    correctCount: 0,
    totalCount: EXERCISES_PER_LESSON,
    selectedAnswer: null,
    answered: false,
    matchState: null,
    startTime: Date.now(),
  };
  
  // Show lesson screen
  document.getElementById('home-screen').style.display = 'none';
  document.getElementById('lesson-complete').classList.remove('active');
  document.getElementById('lesson-screen').classList.add('active');
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  
  hideFeedback();
  showExercise();
}

function exitLesson() {
  hideFeedback();
  document.getElementById('lesson-screen').classList.remove('active');
  showHome();
}

function generateExercises(les) {
  const exercises = [];
  const words = [...les.woorden];
  
  for (let i = 0; i < EXERCISES_PER_LESSON; i++) {
    const wordIdx = i % words.length;
    const word = words[wordIdx];
    const type = pickExerciseType(i);
    
    switch (type) {
      case 'mc-nl-to-zy':
        exercises.push(createMCExercise(word, les.woorden, 'nl', 'zy'));
        break;
      case 'mc-zy-to-nl':
        exercises.push(createMCExercise(word, les.woorden, 'zy', 'nl'));
        break;
      case 'type-nl-to-zy':
        exercises.push(createTypeExercise(word, 'nl', 'zy'));
        break;
      case 'type-zy-to-nl':
        exercises.push(createTypeExercise(word, 'zy', 'nl'));
        break;
      case 'match':
        exercises.push(createMatchExercise(les.woorden));
        break;
    }
  }
  
  return exercises;
}

function pickExerciseType(index) {
  const types = [
    'mc-nl-to-zy',
    'mc-zy-to-nl', 
    'type-nl-to-zy',
    'mc-nl-to-zy',
    'match',
    'mc-zy-to-nl',
    'type-zy-to-nl',
    'mc-nl-to-zy',
    'type-nl-to-zy',
    'mc-zy-to-nl',
  ];
  return types[index % types.length];
}

function createMCExercise(word, allWords, fromLang, toLang) {
  const correctAnswer = word[toLang];
  const wrongAnswers = allWords
    .filter(w => w[toLang] !== correctAnswer)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map(w => w[toLang]);
  
  const options = shuffle([correctAnswer, ...wrongAnswers]);
  
  return {
    type: 'multiple-choice',
    prompt: fromLang === 'nl' ? 'Vertaal dit woord naar Zyrian' : 'Vertaal dit Zyrian woord',
    question: word[fromLang],
    correctAnswer,
    options,
    fromLang,
    toLang,
  };
}

function createTypeExercise(word, fromLang, toLang) {
  return {
    type: 'typing',
    prompt: fromLang === 'nl' ? 'Schrijf de Zyrian vertaling' : 'Schrijf de Nederlandse vertaling',
    question: word[fromLang],
    correctAnswer: word[toLang],
    fromLang,
    toLang,
  };
}

function createMatchExercise(allWords) {
  const selected = shuffle([...allWords]).slice(0, 4);
  return {
    type: 'match',
    prompt: 'Verbind de woorden',
    pairs: selected.map(w => ({ nl: w.nl, zy: w.zy })),
  };
}

// ===== EXERCISE RENDERING =====
function showExercise() {
  const exercise = session.exercises[session.currentIndex];
  if (!exercise) return;
  
  session.selectedAnswer = null;
  session.answered = false;
  session.matchState = null;
  
  // Update progress bar
  const progress = (session.currentIndex / session.totalCount) * 100;
  document.getElementById('lesson-progress-bar').style.width = `${progress}%`;
  document.getElementById('lesson-progress-text').textContent = 
    `${session.currentIndex}/${session.totalCount}`;
  
  // Show action buttons
  document.getElementById('action-buttons').style.display = 'block';
  document.getElementById('btn-check').disabled = true;
  document.getElementById('btn-skip').style.display = 'block';
  
  const area = document.getElementById('exercise-area');
  
  switch (exercise.type) {
    case 'multiple-choice':
      renderMultipleChoice(area, exercise);
      break;
    case 'typing':
      renderTyping(area, exercise);
      break;
    case 'match':
      renderMatch(area, exercise);
      document.getElementById('action-buttons').style.display = 'none';
      break;
  }
}

function renderMultipleChoice(area, exercise) {
  const langLabel = exercise.fromLang === 'nl' ? 'Nederlands' : 'Zyrian';
  
  area.innerHTML = `
    <p class="exercise-prompt">${exercise.prompt}</p>
    <p class="exercise-word">
      <span class="highlight">${exercise.question}</span>
    </p>
    <div class="choices-grid">
      ${exercise.options.map((opt, i) => `
        <button class="choice-btn" onclick="selectChoice(${i})" data-index="${i}">${opt}</button>
      `).join('')}
    </div>
  `;
}

function renderTyping(area, exercise) {
  area.innerHTML = `
    <p class="exercise-prompt">${exercise.prompt}</p>
    <p class="exercise-word">
      <span class="highlight">${exercise.question}</span>
    </p>
    <div class="type-input-container">
      <input type="text" class="type-input" id="type-answer" 
        placeholder="Typ je antwoord..." autocomplete="off" autocapitalize="off"
        onkeydown="handleTypeKeydown(event)">
    </div>
  `;
  
  const input = document.getElementById('type-answer');
  input.addEventListener('input', () => {
    document.getElementById('btn-check').disabled = input.value.trim().length === 0;
    session.selectedAnswer = input.value.trim().toLowerCase();
  });
  
  setTimeout(() => input.focus(), 100);
}

function renderMatch(area, exercise) {
  const pairs = exercise.pairs;
  const nlItems = shuffle(pairs.map((p, i) => ({ text: p.nl, pairId: i, side: 'nl' })));
  const zyItems = shuffle(pairs.map((p, i) => ({ text: p.zy, pairId: i, side: 'zy' })));
  
  session.matchState = {
    matched: new Set(),
    selected: null,
    totalPairs: pairs.length,
    matchedCount: 0,
    errors: 0,
  };
  
  area.innerHTML = `
    <p class="exercise-prompt">${exercise.prompt}</p>
    <div class="match-container">
      <div>
        ${nlItems.map((item, i) => `
          <button class="match-btn" data-pair="${item.pairId}" data-side="nl" 
            onclick="selectMatch(this)" style="margin-bottom: 10px">
            ${item.text}
          </button>
        `).join('')}
      </div>
      <div>
        ${zyItems.map((item, i) => `
          <button class="match-btn" data-pair="${item.pairId}" data-side="zy" 
            onclick="selectMatch(this)" style="margin-bottom: 10px">
            ${item.text}
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

// ===== INTERACTION HANDLERS =====
function selectChoice(index) {
  if (session.answered) return;
  
  // Remove previous selection
  document.querySelectorAll('.choice-btn').forEach(btn => btn.classList.remove('selected'));
  
  // Select new
  const btn = document.querySelector(`.choice-btn[data-index="${index}"]`);
  btn.classList.add('selected');
  
  const exercise = session.exercises[session.currentIndex];
  session.selectedAnswer = exercise.options[index];
  document.getElementById('btn-check').disabled = false;
}

function selectMatch(btn) {
  const ms = session.matchState;
  if (!ms) return;
  
  const pairId = parseInt(btn.dataset.pair);
  const side = btn.dataset.side;
  
  if (ms.matched.has(pairId + '-' + side)) return;
  
  if (!ms.selected) {
    // First selection
    document.querySelectorAll('.match-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    ms.selected = { pairId, side, btn };
  } else {
    // Second selection
    if (ms.selected.side === side) {
      // Same side, change selection
      document.querySelectorAll('.match-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      ms.selected = { pairId, side, btn };
      return;
    }
    
    // Check if match
    if (ms.selected.pairId === pairId) {
      // Correct match!
      ms.selected.btn.classList.remove('selected');
      ms.selected.btn.classList.add('matched');
      btn.classList.add('matched');
      playMatchSound();
      ms.matched.add(pairId + '-' + ms.selected.side);
      ms.matched.add(pairId + '-' + side);
      ms.matchedCount++;
      ms.selected = null;
      
      // Check if all matched
      if (ms.matchedCount === ms.totalPairs) {
        const noErrors = ms.errors === 0;
        if (noErrors) session.correctCount++;
        
        setTimeout(() => {
          showFeedback(noErrors, noErrors ? 'Alle paren gevonden!' : 'Alle paren gevonden, maar met fouten');
        }, 500);
      }
    } else {
      // Wrong match
      ms.errors++;
      ms.selected.btn.classList.remove('selected');
      ms.selected.btn.classList.add('wrong');
      btn.classList.add('wrong');
      
      const prevBtn = ms.selected.btn;
      setTimeout(() => {
        prevBtn.classList.remove('wrong');
        btn.classList.remove('wrong');
      }, 600);
      
      ms.selected = null;
    }
  }
}

function handleTypeKeydown(event) {
  if (event.key === 'Enter') {
    const input = document.getElementById('type-answer');
    if (input.value.trim().length > 0) {
      session.selectedAnswer = input.value.trim().toLowerCase();
      document.getElementById('btn-check').disabled = false;
      checkAnswer();
    }
  }
}

// ===== ANSWER CHECKING =====
function checkAnswer() {
  if (session.answered || session.selectedAnswer === null) return;
  session.answered = true;
  
  const exercise = session.exercises[session.currentIndex];
  let isCorrect = false;
  
  switch (exercise.type) {
    case 'multiple-choice': {
      isCorrect = session.selectedAnswer === exercise.correctAnswer;
      
      document.querySelectorAll('.choice-btn').forEach(btn => {
        const optionText = btn.textContent.trim();
        if (optionText === exercise.correctAnswer) {
          btn.classList.add('correct');
        } else if (btn.classList.contains('selected') && !isCorrect) {
          btn.classList.add('incorrect');
        }
        btn.style.pointerEvents = 'none';
      });
      break;
    }
    case 'typing': {
      const answer = session.selectedAnswer.toLowerCase().trim();
      const correct = exercise.correctAnswer.toLowerCase().trim();
      isCorrect = answer === correct;
      
      const input = document.getElementById('type-answer');
      input.classList.add(isCorrect ? 'correct' : 'incorrect');
      input.disabled = true;
      break;
    }
  }
  
  if (isCorrect) session.correctCount++;
  
  // Hide action buttons
  document.getElementById('action-buttons').style.display = 'none';
  
  // Show feedback
  const correctText = !isCorrect && exercise.correctAnswer
    ? `Juiste antwoord: ${exercise.correctAnswer}`
    : '';
  
  if (isCorrect) playCorrectSound(); else playWrongSound();
  showFeedback(isCorrect, isCorrect ? 'Goed zo!' : 'Niet goed!', correctText);
}

function skipQuestion() {
  session.answered = true;
  const exercise = session.exercises[session.currentIndex];
  
  // Show correct answer
  if (exercise.type === 'multiple-choice') {
    document.querySelectorAll('.choice-btn').forEach(btn => {
      if (btn.textContent.trim() === exercise.correctAnswer) {
        btn.classList.add('correct');
      }
      btn.style.pointerEvents = 'none';
    });
  }
  
  document.getElementById('action-buttons').style.display = 'none';
  
  playWrongSound();
  const answer = exercise.correctAnswer || '';
  showFeedback(false, 'Overgeslagen', answer ? `Het antwoord was: ${answer}` : '');
}

// ===== FEEDBACK =====
function showFeedback(isCorrect, text, answerText = '') {
  const bar = document.getElementById('feedback-bar');
  const icon = document.getElementById('feedback-icon');
  const textEl = document.getElementById('feedback-text');
  const answerEl = document.getElementById('feedback-answer');
  const continueBtn = document.getElementById('btn-continue');
  
  bar.className = `feedback-bar visible ${isCorrect ? 'correct' : 'incorrect'}`;
  icon.textContent = isCorrect ? '✅' : '❌';
  textEl.textContent = text;
  answerEl.textContent = answerText;
  continueBtn.className = `btn-continue ${isCorrect ? 'correct' : 'incorrect'}`;
  
  // Keyboard shortcut
  document.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      nextExercise();
    }
  };
}

function hideFeedback() {
  const bar = document.getElementById('feedback-bar');
  bar.classList.remove('visible');
  document.onkeydown = null;
}

// ===== LESSON FLOW =====
function nextExercise() {
  hideFeedback();
  session.currentIndex++;
  
  if (session.currentIndex >= session.totalCount) {
    completeLesson();
  } else {
    showExercise();
  }
}

function completeLesson() {
  const les = LESSEN.find(l => l.id === session.lessonId);
  const accuracy = Math.round((session.correctCount / session.totalCount) * 100);
  const xpEarned = Math.round(10 + (accuracy / 100) * 20);
  const stars = accuracy >= 100 ? 3 : accuracy >= 70 ? 2 : accuracy >= 40 ? 1 : 0;
  
  // Save progress
  const prev = state.completedLessons[session.lessonId];
  if (!prev || accuracy > prev.score) {
    state.completedLessons[session.lessonId] = {
      score: accuracy,
      stars,
      attempts: (prev?.attempts || 0) + 1,
    };
  } else {
    state.completedLessons[session.lessonId].attempts++;
  }
  
  state.xp += xpEarned;
  state.wordsMastered = Object.keys(state.completedLessons).length * 10;
  markActiveToday();
  saveProgress();
  
  // Update progress bar to 100%
  document.getElementById('lesson-progress-bar').style.width = '100%';
  document.getElementById('lesson-progress-text').textContent = 
    `${session.totalCount}/${session.totalCount}`;
  
  // Hide lesson, show complete
  document.getElementById('lesson-screen').classList.remove('active');
  document.getElementById('lesson-complete').classList.add('active');
  
  // Fill complete screen
  document.getElementById('complete-lesson-name').textContent = 
    les ? `${les.emoji} ${les.titel}` : '';
  document.getElementById('complete-xp').textContent = `+${xpEarned}`;
  document.getElementById('complete-accuracy').textContent = `${accuracy}%`;
  document.getElementById('complete-score').textContent = `${stars}/3 ⭐`;
  
  updateUI();
  
  // Effects
  playCompleteSound();
  showXPPopup(`+${xpEarned} XP`);
  if (accuracy >= 70) {
    setTimeout(launchConfetti, 300);
  }
}

// ===== WOORDENBOEK =====
function renderWoordenboek() {
  const list = document.getElementById('word-list');
  const query = (document.getElementById('search-input').value || '').toLowerCase().trim();
  
  let html = '';
  
  LESSEN.forEach(les => {
    const filteredWords = les.woorden.filter(w => 
      !query || w.nl.includes(query) || w.zy.includes(query)
    );
    
    if (filteredWords.length === 0) return;
    
    html += `<div class="word-category-header">${les.emoji} ${les.titel}</div>`;
    
    filteredWords.forEach(w => {
      html += `
        <div class="word-item">
          <span class="word-nl">${w.nl}</span>
          <span class="word-zy">${w.zy}</span>
        </div>
      `;
    });
  });
  
  if (!html) {
    html = '<div style="text-align:center;color:var(--text-dim);padding:40px 0;">Geen woorden gevonden</div>';
  }
  
  list.innerHTML = html;
}

function filterWords() {
  renderWoordenboek();
}

// ===== RESET =====
function resetProgress() {
  if (confirm('Weet je zeker dat je al je voortgang wilt resetten? Dit kan niet ongedaan worden gemaakt.')) {
    state = {
      xp: 0,
      streak: 0,
      lastActiveDate: null,
      completedLessons: {},
      wordsMastered: 0,
      currentTab: 'profile',
    };
    saveProgress();
    updateUI();
    showToast('Voortgang gereset', 'info');
  }
}

// ===== SOUND EFFECTS (Web Audio API) =====
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function playCorrectSound() {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    gain.gain.value = 0.15;
    osc.frequency.setValueAtTime(523, ctx.currentTime);      // C5
    osc.frequency.setValueAtTime(659, ctx.currentTime + 0.1); // E5
    osc.frequency.setValueAtTime(784, ctx.currentTime + 0.2); // G5
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.4);
  } catch (e) {}
}

function playWrongSound() {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sawtooth';
    gain.gain.value = 0.08;
    osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.setValueAtTime(150, ctx.currentTime + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  } catch (e) {}
}

function playMatchSound() {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    gain.gain.value = 0.12;
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  } catch (e) {}
}

function playCompleteSound() {
  try {
    const ctx = getAudioCtx();
    const notes = [523, 659, 784, 1047]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      gain.gain.value = 0.12;
      osc.frequency.value = freq;
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.3);
      osc.start(ctx.currentTime + i * 0.15);
      osc.stop(ctx.currentTime + i * 0.15 + 0.3);
    });
  } catch (e) {}
}

// ===== EFFECTS =====
function showXPPopup(text) {
  const popup = document.getElementById('xp-popup');
  popup.textContent = text;
  popup.classList.remove('visible');
  void popup.offsetWidth; // Force reflow
  popup.classList.add('visible');
  setTimeout(() => popup.classList.remove('visible'), 1600);
}

function showToast(text, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = text;
  toast.className = `toast ${type} visible`;
  setTimeout(() => toast.classList.remove('visible'), 2500);
}

function launchConfetti() {
  const container = document.getElementById('confetti-container');
  container.innerHTML = '';
  
  const colors = ['#58cc02', '#1cb0f6', '#ff4b4b', '#ffc800', '#ce82ff', '#ff9600'];
  
  for (let i = 0; i < 60; i++) {
    const confetti = document.createElement('div');
    confetti.className = 'confetti';
    confetti.style.left = Math.random() * 100 + '%';
    confetti.style.top = -10 + 'px';
    confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    confetti.style.width = (Math.random() * 8 + 5) + 'px';
    confetti.style.height = (Math.random() * 8 + 5) + 'px';
    confetti.style.animationDuration = (Math.random() * 2 + 1.5) + 's';
    confetti.style.animationDelay = (Math.random() * 0.8) + 's';
    container.appendChild(confetti);
  }
  
  setTimeout(() => container.innerHTML = '', 4000);
}

// ===== UTILS =====
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ===== INIT =====
loadProgress();
switchTab('home');
