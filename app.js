class SoundController { // Sound controller class to synthesize correct and wrong sounds using Web Audio API
  constructor() { // Constructor initializing audio state and volume properties
    this.muted = false; // Flag checking if audio is currently muted
    this.volume = 0.5; // Current volume scale value (0.0 to 1.0)
    this.audioCtx = null; // Lazy initialized AudioContext instance
  } // Terminating constructor block
  init() { // Initialize Web Audio context on user interaction if not already done
    if (!this.audioCtx) { // If context is not yet initialized
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)(); // Create a new AudioContext
    } // End of conditional check block
    // Resume AudioContext if it is suspended by the browser
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      // Trigger context resume function
      this.audioCtx.resume();
    // End of check for suspended context
    }
  } // Terminating init block
  setVolume(val) { // Set volume level to a new value
    this.volume = val; // Update the local volume property value
  } // Terminating setVolume block
  setMuted(isMuted) { // Set mute state to true or false
    this.muted = isMuted; // Update the local muted boolean state
  } // Terminating setMuted block
  playCorrect() { // Play correct answer chime sound
    if (this.muted || this.volume <= 0) return; // Skip playing sound if muted or volume is set to zero
    this.init(); // Ensure the audio context is initialized
    const osc = this.audioCtx.createOscillator(); // Create oscillator node to generate tone
    const gainNode = this.audioCtx.createGain(); // Create gain node to control sound volume envelope
    osc.connect(gainNode); // Connect oscillator output to gain node input
    gainNode.connect(this.audioCtx.destination); // Connect gain node output to destination
    osc.type = "triangle"; // Use triangle wave type for a pleasant, softer tone
    osc.frequency.setValueAtTime(523.25, this.audioCtx.currentTime); // Set frequency to 523.25 Hz (C5)
    osc.frequency.setValueAtTime(659.25, this.audioCtx.currentTime + 0.1); // Slide to 659.25 Hz (E5)
    osc.frequency.setValueAtTime(783.99, this.audioCtx.currentTime + 0.2); // Slide to 783.99 Hz (G5)
    gainNode.gain.setValueAtTime(this.volume * 0.15, this.audioCtx.currentTime); // Set initial gain volume
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.4); // Volume fade to silent
    osc.start(); // Start oscillator immediately
    osc.stop(this.audioCtx.currentTime + 0.4); // Stop oscillator at 0.4 seconds
  } // Terminating playCorrect block
  playIncorrect() { // Play incorrect answer buzzer sound
    if (this.muted || this.volume <= 0) return; // Skip playing sound if muted or volume is set to zero
    this.init(); // Ensure the audio context is initialized
    const osc = this.audioCtx.createOscillator(); // Create oscillator node to generate tone
    const gainNode = this.audioCtx.createGain(); // Create gain node to control sound volume envelope
    osc.connect(gainNode); // Connect oscillator output to gain node input
    gainNode.connect(this.audioCtx.destination); // Connect gain node output to destination
    osc.type = "sawtooth"; // Use sawtooth wave type for a harsher buzz tone
    osc.frequency.setValueAtTime(150, this.audioCtx.currentTime); // Set frequency to 150 Hz
    osc.frequency.setValueAtTime(100, this.audioCtx.currentTime + 0.15); // Slide down to 100 Hz
    gainNode.gain.setValueAtTime(this.volume * 0.15, this.audioCtx.currentTime); // Set initial gain volume
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.3); // Volume fade to silent
    osc.start(); // Start oscillator immediately
    osc.stop(this.audioCtx.currentTime + 0.3); // Stop oscillator at 0.3 seconds
  } // Terminating playIncorrect block
  // Play celebration audio file for 100% score achievement
  playFanfare() {
    // Return early if sound is muted or volume is set to zero
    if (this.muted || this.volume <= 0) return;
    // Instantiate new audio element with celebration audio path
    const audio = new Audio("/celebration.webm");
    // Sync audio element volume scaled down by 0.15 with controller volume
    audio.volume = this.volume * 0.15;
    // Start audio playback
    audio.play();
  // Closing brace of playFanfare method
  }
} // Terminating SoundController class
const soundController = new SoundController(); // Create global sound controller instance
let generatedQuizData = null; // Global variable to store the list of generated quiz items for exporting
let userAnswers = []; // Global array to record user selections for each question in the active quiz
// Index of the currently displayed quiz question (0-indexed)
let activeQuestionIndex = 0;
// Global variable to track active quiz generation request abort state
let generationAbortController = null;
const themeToggle = document.getElementById("themeToggle"); // Reference to the theme switch button element
const courseUrlInput = document.getElementById("courseUrlInput"); // Reference to the course URL input field
const loadOutlineBtn = document.getElementById("loadOutlineBtn"); // Reference to the load outline button element
const courseOutlineTree = document.getElementById("courseOutlineTree"); // Reference to the outline tree container
const courseTitleHeader = document.getElementById("courseTitleHeader"); // Reference to the dynamic syllabus title label
const sapCookie = document.getElementById("sapCookie"); // Reference to the SAP session cookie password entry field
const difficulty = document.getElementById("difficulty"); // Reference to the difficulty configuration selector dropdown
const geminiModel = document.getElementById("geminiModel"); // Reference to the Gemini model selection selector dropdown
// Reference to the Gemini API key password entry field
const geminiApiKey = document.getElementById("geminiApiKey");
const geminiKeyWrapper = document.getElementById("geminiKeyWrapper"); // Reference to the API key input wrapper
const geminiModelWrapper = document.getElementById("geminiModelWrapper"); // Reference to the model selection wrapper
const loadModelsBtn = document.getElementById("loadModelsBtn"); // Reference to the button that loads models
const changeKeyBtn = document.getElementById("changeKeyBtn"); // Reference to the button to revert to key input mode
const qCount = document.getElementById("qCount"); // Reference to the questions count configuration number input
const generateBtn = document.getElementById("generateBtn"); // Reference to the quiz generation trigger button
const statusContainer = document.getElementById("statusContainer"); // Reference to the dynamic status container
const activeQuestionCard = document.getElementById("activeQuestionCard"); // Reference to the player question block wrapper
const questionIndicator = document.getElementById("questionIndicator"); // Reference to the question progress label element
const progressBarFill = document.getElementById("progressBarFill"); // Reference to the progress bar element fill width
const prevQuestionBtn = document.getElementById("prevQuestionBtn"); // Reference to the player's previous button control
const nextQuestionBtn = document.getElementById("nextQuestionBtn"); // Reference to the player's next or finish button control
const correctScore = document.getElementById("correctScore"); // Reference to correct answers ratio numerator element
const totalQuestionsCount = document.getElementById("totalQuestionsCount"); // Reference to total answers ratio denominator element
const percentScore = document.getElementById("percentScore"); // Reference to percentage display text label element
const ratingTitle = document.getElementById("ratingTitle"); // Reference to performance feedback heading label
const ratingFeedback = document.getElementById("ratingFeedback"); // Reference to performance description guide text
const quizReviewList = document.getElementById("quizReviewList"); // Reference to results review list container panel
const retakeQuizBtn = document.getElementById("retakeQuizBtn"); // Reference to the retake quiz trigger button
const startNewQuizBtn = document.getElementById("startNewQuizBtn"); // Reference to the start new quiz trigger button
const muteToggle = document.getElementById("muteToggle"); // Reference to the mute toggling button element
const volumeSlider = document.getElementById("volumeSlider"); // Reference to the volume slider input element
const quitQuizBtn = document.getElementById("quitQuizBtn"); // Reference to the quit quiz button element in player layout
const outlineSidebar = document.getElementById("outlineSidebar"); // Reference to the outline sidebar container element
const selectAllBtn = document.getElementById("selectAllBtn"); // Reference to the select all outline items button element
const deselectAllBtn = document.getElementById("deselectAllBtn"); // Reference to the deselect all outline items button element
const wizardLayout = document.querySelector(".wizard-layout"); // Reference to the wizard layout main container element
const backToStep1 = document.getElementById("backToStep1"); // Reference to navigate back to step 1 button control
// Reference to the central card container element
const wizardCard = document.getElementById("wizardCard");
// Reference to the PDF export button element
const exportPdfBtn = document.getElementById("exportPdfBtn");
// Reference to the JSON export button element
const exportJsonBtn = document.getElementById("exportJsonBtn");
// Reference to the Text export button element
const exportTextBtn = document.getElementById("exportTextBtn");
// Reference to the focus mode toggle button element
const focusToggleBtn = document.getElementById("focusToggleBtn");
const steps = { // Helper configuration mapping steps to their HTML element IDs
  1: document.getElementById("step1"), // Step 1 element reference
  2: document.getElementById("step2"), // Step 2 element reference (configure settings)
  3: document.getElementById("step3"), // Step 3 element reference (quiz player)
  4: document.getElementById("step4") // Step 4 element reference (score summary)
}; // End steps configuration map
function goToStep(stepNumber) { // Core state transition function to show/hide wizard steps
  // Query existing confetti canvas by ID
  const existingConfetti = document.getElementById("confetti-canvas");
  // Check if a confetti canvas exists on the screen and we are not navigating to the results step
  if (existingConfetti && stepNumber !== 4) {
    // Remove the confetti canvas element from the DOM
    existingConfetti.remove();
  // End of existing confetti check
  }
  // Check if transitioning to step 3 (quiz player)
  if (stepNumber === 3) {
    // Add quiz-active class to wizard card to adjust padding
    wizardCard.classList.add("quiz-active");
    // Add quiz-active class to document body to disable vertical scrolling
    document.body.classList.add("quiz-active");
    // Add quiz-active class to HTML element to disable vertical scrolling
    document.documentElement.classList.add("quiz-active");
  // If transitioning to any other step
  } else {
    // Remove quiz-active class from wizard card
    wizardCard.classList.remove("quiz-active");
    // Remove quiz-active class from document body
    document.body.classList.remove("quiz-active");
    // Remove quiz-active class from HTML element
    document.documentElement.classList.remove("quiz-active");
  // End step 3 check
  }
  Object.keys(steps).forEach((num) => { // Iterating through all mapped step keys
    if (parseInt(num, 10) === stepNumber) { // If the current step key matches target step number
      steps[num].classList.remove("hidden"); // Remove hidden utility class to reveal container
    } else { // Fallback if key does not match target step number
      steps[num].classList.add("hidden"); // Add hidden utility class to conceal container
    } // End key evaluation conditional block
  }); // Terminating iterator loop
  statusContainer.classList.add("hidden"); // Hide status logs panel on step transitions
  if (stepNumber === 1) { // If transitioning to step 1
    outlineSidebar.classList.add("hidden"); // Hide the course outline sidebar container
    wizardLayout.classList.remove("has-sidebar"); // Remove has-sidebar grid styling from layout container
    // Add step-1-active class to document body to center title and hide controls
    document.body.classList.add("step-1-active");
  } else { // If transitioning to steps 2, 3, or 4
    outlineSidebar.classList.remove("hidden"); // Reveal the course outline sidebar container
    wizardLayout.classList.add("has-sidebar"); // Add has-sidebar grid styling to layout container
    // Remove step-1-active class from document body to show controls
    document.body.classList.remove("step-1-active");
    if (stepNumber === 3 || stepNumber === 4) { // If transitioning to active player or results steps
      outlineSidebar.classList.add("read-only"); // Lock outline checkboxes interactions by applying read-only class
    } else { // If transitioning to configuration step
      outlineSidebar.classList.remove("read-only"); // Unlock outline checkboxes interactions by removing read-only class
    } // End of step sub-selection conditional check
  } // End of sidebar visibility conditional block
  // Check if target step is not step 3 to automatically exit focus mode
  if (stepNumber !== 3) {
    // Remove focus-mode-active class from document body
    document.body.classList.remove("focus-mode-active");
    // Reset focus mode toggle button text content to default
    focusToggleBtn.textContent = "🎯 Focus Mode";
    // End of focus mode auto reset check
  }
} // Terminating goToStep state transition function
themeToggle.addEventListener("click", () => { // Binding click listener event on theme toggle button
  const body = document.body; // Referencing the document body element node
  if (body.classList.contains("dark-mode")) { // Checking if dark-mode styling class is currently active
    body.classList.remove("dark-mode"); // Removing dark-mode class from body tag
    body.classList.add("light-mode"); // Applying light-mode class to body tag
    themeToggle.textContent = "🌙 Toggle Dark Mode"; // Updating toggle button text label
  } else { // Fallback block if light mode is currently active
    body.classList.remove("light-mode"); // Removing light-mode class from body tag
    body.classList.add("dark-mode"); // Applying dark-mode class to body tag
    themeToggle.textContent = "☀️ Toggle Light Mode"; // Updating toggle button text label
  } // End of conditional check block
}); // Terminating themeToggle click event listener
// Binding click listener to navigate back from step 2 to step 1 and abort generation if active
backToStep1.addEventListener("click", () => {
  // Check if a quiz generation request is currently active
  if (generationAbortController) {
    // Cancel the active generation request using the abort controller
    generationAbortController.abort();
  }
  // Moving back to step 1 course URL input screen
  goToStep(1);
});
selectAllBtn.addEventListener("click", () => { // Binding click listener to select all button
  const checkboxes = Array.from(courseOutlineTree.querySelectorAll("input[type='checkbox']")); // Querying all unit and lesson checkboxes in the outline tree
  checkboxes.forEach((chk) => { // Iterating through each checkbox element
    chk.checked = true; // Setting check status to true to select the item
  }); // Terminating checkboxes iterator loop
}); // Terminating selectAllBtn click event listener
deselectAllBtn.addEventListener("click", () => { // Binding click listener to deselect all button
  const checkboxes = Array.from(courseOutlineTree.querySelectorAll("input[type='checkbox']")); // Querying all unit and lesson checkboxes in the outline tree
  checkboxes.forEach((chk) => { // Iterating through each checkbox element
    chk.checked = false; // Setting check status to false to deselect the item
  }); // Terminating checkboxes iterator loop
}); // Terminating deselectAllBtn click event listener
loadOutlineBtn.addEventListener("click", async () => { // Binding click listener event on load outline button
  const courseUrl = courseUrlInput.value.trim(); // Retrieving and cleaning the course URL/slug input
  if (!courseUrl) { // Validating if course URL or slug was provided
    showStatus("Please enter a Course URL or slug to load the outline.", "error"); // Displaying validation warning to user
    return; // Terminating click handler execution
  } // End of validation check
  showStatus('<div class="loader-spinner"></div><p>Fetching and parsing course structure... Please wait.</p>', "loading"); // Setting loading state inside status box
  courseOutlineTree.innerHTML = ""; // Clearing previous outline tree elements
  const payload = { // Preparing parameters object to post to the Python outline API
    course_url: courseUrl, // Injecting course URL or slug
    sap_session_cookie: sapCookie.value // Injecting custom user-provided SAP cookie string
  }; // End of payload construction
  try { // Try block to capture network and server errors
    const response = await fetch("/api/fetch-course-outline", { // Calling local HTTP server fetch course outline API route
      method: "POST", // Specifying POST request method
      headers: { "Content-Type": "application/json" }, // Specifying JSON payload content header type
      body: JSON.stringify(payload) // Converting payload object to JSON string
    }); // End of fetch request
    const data = await response.json(); // Parsing JSON response payload into a JS object
    if (data.success) { // Checking if fetching course outline succeeded
      courseTitleHeader.textContent = data.title; // Setting outline panel header title dynamically
      renderOutline(data.outline); // Invoking outline UI renderer function
      goToStep(2); // Moving directly to step 2 configure settings screen
    } else { // Handling logical server failures
      showStatus(`Error: ${data.error}`, "error"); // Displaying server error details to the user
    } // End of success check
  } catch (error) { // Catching connection failures
    showStatus(`Failed to communicate with local server: ${error.message}`, "error"); // Showing connection error alert
  } // End of try-catch block
}); // Terminating loadOutlineBtn click event listener
function renderOutline(outline) { // Core function to construct and insert course outline DOM nodes
  courseOutlineTree.innerHTML = ""; // Clearing outline container before appending new outline elements
  outline.forEach((unit, unitIdx) => { // Iterating through the units list in the outline
    const unitDiv = document.createElement("div"); // Creating wrap container element for the unit section
    unitDiv.className = "outline-unit"; // Adding unit block CSS styling class name
    const unitHeader = document.createElement("div"); // Creating header container element for unit title and checkbox
    unitHeader.className = "outline-unit-header"; // Adding unit header CSS styling class name
    const unitCheckbox = document.createElement("input"); // Creating checkbox input element for unit selection
    unitCheckbox.type = "checkbox"; // Setting input type to checkbox
    unitCheckbox.id = `unit-chk-${unitIdx}`; // Assigning unique ID for label relationship and checkbox identity
    unitCheckbox.checked = true; // Setting default state to checked
    const unitLabel = document.createElement("label"); // Creating label element for unit checkbox
    unitLabel.htmlFor = `unit-chk-${unitIdx}`; // Setting label target element association
    unitLabel.textContent = unit.title; // Setting unit title text value
    unitHeader.appendChild(unitCheckbox); // Appending checkbox to unit header container
    unitHeader.appendChild(unitLabel); // Appending label to unit header container
    unitDiv.appendChild(unitHeader); // Appending unit header to unit wrap container
    const lessonsListDiv = document.createElement("div"); // Creating wrap container for lesson checklist under unit
    lessonsListDiv.className = "outline-lessons-list"; // Adding lessons list CSS styling class name
    unit.lessons.forEach((lesson, lessonIdx) => { // Iterating through lessons array inside the unit
      const lessonItem = document.createElement("div"); // Creating container element for lesson checkbox and title
      lessonItem.className = "outline-lesson-item"; // Adding lesson item CSS styling class name
      const lessonCheckbox = document.createElement("input"); // Creating checkbox input element for lesson selection
      lessonCheckbox.type = "checkbox"; // Setting input type to checkbox
      lessonCheckbox.className = "lesson-chk"; // Adding common lesson checkbox class for queries
      lessonCheckbox.id = `lesson-chk-${unitIdx}-${lessonIdx}`; // Assigning unique ID for lesson checkbox
      lessonCheckbox.value = lesson.url; // Storing full lesson URL as checkbox value
      lessonCheckbox.dataset.title = lesson.title; // Storing lesson title as data attribute
      lessonCheckbox.checked = true; // Setting default state to checked
      const lessonLabel = document.createElement("label"); // Creating label element for lesson checkbox
      lessonLabel.htmlFor = `lesson-chk-${unitIdx}-${lessonIdx}`; // Setting label target element association
      lessonLabel.textContent = lesson.title; // Setting lesson title text value
      lessonItem.appendChild(lessonCheckbox); // Appending checkbox to lesson item container
      lessonItem.appendChild(lessonLabel); // Appending label to lesson item container
      lessonsListDiv.appendChild(lessonItem); // Appending lesson item container to lessons list container
      lessonCheckbox.addEventListener("change", () => { // Binding change listener on lesson checkbox
        if (!lessonCheckbox.checked) { // Check if lesson is unchecked
          unitCheckbox.checked = false; // Uncheck unit checkbox when any of its lessons are unchecked
        } else { // If lesson is checked
          const siblingChks = Array.from(lessonsListDiv.querySelectorAll(".lesson-chk")); // Query all lesson checkboxes under same unit
          const allChecked = siblingChks.every(chk => chk.checked); // Check if all sibling lessons are checked
          if (allChecked) { // If all sibling lessons are checked
            unitCheckbox.checked = true; // Check unit checkbox if all its child lessons are checked
          } // End sibling validation check
        } // End lesson check check
      }); // Terminating lessonCheckbox change event listener
    }); // Terminating lessons list loop
    unitDiv.appendChild(lessonsListDiv); // Appending lessons list to unit wrap container
    unitCheckbox.addEventListener("change", () => { // Binding change listener on unit checkbox
      const childChks = Array.from(lessonsListDiv.querySelectorAll(".lesson-chk")); // Query all lesson checkboxes under this unit
      childChks.forEach(chk => { // Iterating through child lesson checkboxes
        chk.checked = unitCheckbox.checked; // Synchronize child checkbox checked state with parent unit checkbox state
      }); // Terminating child checkboxes iterator
    }); // Terminating unitCheckbox change event listener
    courseOutlineTree.appendChild(unitDiv); // Inserting completed unit block into outline tree container
  }); // Terminating outline units list loop
} // Terminating renderOutline function
// Helper function to disable or enable configurations during generation
function setConfigurationsDisabled(disabled) {
  // Set disabled state on difficulty selector dropdown
  difficulty.disabled = disabled;
  // Set disabled state on question count numeric input
  qCount.disabled = disabled;
  // Set disabled state on Gemini model selector dropdown
  geminiModel.disabled = disabled;
  // Set disabled state on Gemini API key input
  geminiApiKey.disabled = disabled;
  // Set disabled state on SAP session cookie input
  sapCookie.disabled = disabled;
  // Set disabled state on back button control
  backToStep1.disabled = disabled;
// End setConfigurationsDisabled helper function
}
// Add event listener to handle quiz generation and cancellation on click
generateBtn.addEventListener("click", async () => {
  // If a quiz generation is already in progress, abort it
  if (generationAbortController) {
    // Invoke the abort method to cancel the fetch request
    generationAbortController.abort();
    // Return early to prevent initiating another request
    return;
  }
  // Querying all checked lesson checkboxes in outline tree
  const lessonCheckboxes = Array.from(courseOutlineTree.querySelectorAll(".lesson-chk:checked"));
  // Set target lessons to checked checkboxes value URLs
  const rawUnits = lessonCheckboxes.map(chk => chk.value);
  // Validating if any lesson was selected by the user
  if (rawUnits.length === 0) {
    // Displaying validation warning to user
    showStatus("Please select at least one lesson before generating the quiz.", "error");
    // Terminating click handler execution
    return;
  }
  // Disable interaction with content selector sidebar during quiz generation
  outlineSidebar.classList.add("read-only");
  // Disable configuration input elements
  setConfigurationsDisabled(true);
  // Define AI thinking process messages array
  const thinkingMessages = ["Initializing AI model...", "Analyzing course content...", "Extracting key learning objectives...", "Generating relevant questions...", "Formulating plausible distractors...", "Validating answers and explanations...", "Finalizing quiz structure..."];
  // Initialize message index tracker
  let msgIndex = 0;
  // Setting initial loading state inside status box with first message and progress bar
  showStatus(`
    <div class="loader-spinner"></div>
    <p id="loadingMessageText">${thinkingMessages[0]}</p>
    <div class="progress-bar-container" style="margin-top: 15px; width: 80%; max-width: 300px; margin-left: auto; margin-right: auto;">
      <div id="generationProgressBar" class="progress-bar-fill" style="width: 5%; transition: width 1s ease;"></div>
    </div>
  `, "loading");
  // Set interval to rotate thinking messages every 2.5 seconds
  const messageInterval = setInterval(() => {
    // Increment index circularly
    msgIndex = (msgIndex + 1) % thinkingMessages.length;
    // Query the message text element
    const msgEl = document.getElementById("loadingMessageText");
    // Query the progress bar element
    const progressEl = document.getElementById("generationProgressBar");
    // If element exists on page
    if (msgEl) {
      // Update text with next message
      msgEl.textContent = thinkingMessages[msgIndex];
      // Check if progress bar exists
      if (progressEl) {
        // Parse current width
        let currentWidth = parseFloat(progressEl.style.width);
        // Cap artificial progress at 95%
        if (currentWidth < 95) {
          // Increment width by 15% per tick
          let nextWidth = Math.min(95, currentWidth + 15);
          // Update progress bar width
          progressEl.style.width = `${nextWidth}%`;
        // Closing brace for width check
        }
      // Closing brace for progress element check
      }
    // Closing brace for element check
    }
  // Set interval duration to 2500ms
  }, 2500);
  // Instantiating new AbortController to support cancellation
  generationAbortController = new AbortController();
  // Changing button text to signal cancellation mode
  generateBtn.textContent = "Cancel Generation";
  // Adding CSS class to style the button as a cancellation action
  generateBtn.classList.add("cancel-mode");
  // Preparing parameters object to post to the Python API
  const payload = {
    // Injecting target unit IDs array
    unit_ids: rawUnits,
    // Injecting user-selected difficulty string
    difficulty: difficulty.value,
    // Injecting number of questions converted to integer
    count: parseInt(qCount.value, 10),
    // Injecting custom user-provided SAP cookie string
    sap_session_cookie: sapCookie.value,
    // Injecting user-provided Gemini API Key
    gemini_api_key: geminiApiKey.value,
    // Injecting selected Gemini model option
    gemini_model: geminiModel.value
  };
  // Try block to catch network and server errors
  try {
    // Calling local HTTP server generate API route with signal parameter
    const response = await fetch("/api/generate-quiz", {
      // Specifying POST request method
      method: "POST",
      // Specifying JSON payload content header type
      headers: { "Content-Type": "application/json" },
      // Converting payload object to JSON string
      body: JSON.stringify(payload),
      // Supplying abort signal to the fetch request
      signal: generationAbortController.signal
    });
    // Parsing JSON response payload into a JS object
    const data = await response.json();
    // Checking if the generation succeeded
    if (data.success) {
      // Storing returned questions array globally
      generatedQuizData = data.quiz;
      // Initialize and launch the interactive quiz player
      initQuizPlayer(data.quiz);
      // Moving to step 3 quiz player screen
      goToStep(3);
    } else {
      // Enable interaction with content selector sidebar again on generation failure
      outlineSidebar.classList.remove("read-only");
      // Displaying server error details to the user
      showStatus(`Error: ${data.error}`, "error");
    }
  } catch (error) {
    // Enable interaction with content selector sidebar again on connection failure
    outlineSidebar.classList.remove("read-only");
    // Checking if the catch block was entered due to user abort
    if (error.name === "AbortError") {
      // Showing cancellation status confirmation message
      showStatus("Quiz generation was cancelled.", "error");
    } else {
      // Showing standard connection error alert
      showStatus(`Failed to communicate with local server: ${error.message}`, "error");
    }
  } finally {
    // Clear AI thinking message interval
    clearInterval(messageInterval);
    // Resetting global abort controller reference
    generationAbortController = null;
    // Changing button text back to the default label
    generateBtn.textContent = "Generate Quiz";
    // Removing CSS class to restore default button styles
    generateBtn.classList.remove("cancel-mode");
    // Enable configuration input elements
    setConfigurationsDisabled(false);
  }
}); // Terminating generateBtn click event listener
function showStatus(htmlContent, type) { // Helper function to display alerts in statusBox
  statusContainer.className = `status-box ${type}`; // Updating CSS styles depending on status class
  
  // If this is an error and the text is very long, truncate it and add an expand button
  if (type === "error" && htmlContent.length > 150 && !htmlContent.includes('<div')) {
    const shortText = htmlContent.substring(0, 100) + '...';
    statusContainer.innerHTML = `
      <div class="error-summary">${shortText}</div>
      <div class="error-details hidden" style="margin-top: 10px; font-size: 0.9em; white-space: pre-wrap; word-break: break-word;">${htmlContent}</div>
      <button class="expand-error-btn" style="margin-top: 10px; background: transparent; border: 1px solid currentColor; color: inherit; padding: 4px 8px; border-radius: 4px; cursor: pointer; font-size: 0.85em;">Show More</button>
    `;
    const btn = statusContainer.querySelector('.expand-error-btn');
    const details = statusContainer.querySelector('.error-details');
    btn.addEventListener('click', () => {
      if (details.classList.contains('hidden')) {
        details.classList.remove('hidden');
        btn.textContent = 'Show Less';
      } else {
        details.classList.add('hidden');
        btn.textContent = 'Show More';
      }
    });
  } else {
    statusContainer.innerHTML = htmlContent; // Updating inner HTML content with parameters text
  }
  
  statusContainer.classList.remove("hidden"); // Ensure status container is revealed
} // Terminating showStatus helper function
function initQuizPlayer(questions) { // Initializes player variables when starting the quiz
  userAnswers = new Array(questions.length).fill(null); // Creating empty array matching questions size to log answers
  activeQuestionIndex = 0; // Resetting index to show first question
  renderActiveQuestion(); // Invoking active question renderer
} // Terminating initQuizPlayer function
// Helper function to append correct or incorrect SVG icon to option item
function appendIcon(container, type) {
  // Create outer span to hold the icon
  const iconSpan = document.createElement("span");
  // Set class name on icon span depending on type
  iconSpan.className = `option-icon ${type}-icon`;
  // Select the SVG markup based on correct or incorrect evaluation type
  const svgMarkup = type === "correct"
    // Thick checkmark SVG line path with stroke configuration
    ? `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
    // Thick crossmark SVG line path with stroke configuration
    : `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
  // Set SVG markup inside the outer span
  iconSpan.innerHTML = svgMarkup;
  // Append the icon span to the parent container
  container.appendChild(iconSpan);
// Closing brace for appendIcon helper function
}
// Helper function to update score indicator displaying correct answers count
function updateScoreIndicator() {
  // Accumulator variable for correct answers count
  let correctCount = 0;
  // Iterate through each answer user recorded
  userAnswers.forEach((ans, idx) => {
    // Check if the recorded answer is not null and is correct
    if (ans !== null && ans === generatedQuizData[idx].correct_answer) {
      // Increment correct answers count
      correctCount++;
    // End correction checking block
    }
  // End loop over user answers
  });
  // Update progress indicator text showing current progress and correct answers count
  questionIndicator.textContent = `${activeQuestionIndex + 1}/${generatedQuizData.length} | Correct: ${correctCount}`;
// End of updateScoreIndicator function block
}
// Renders the active question node inside the player layout
function renderActiveQuestion() {
  window.scrollTo({ top: 0, behavior: "smooth" }); // Smoothly scroll the viewport back to the top of the page when a new question loads
  const item = generatedQuizData[activeQuestionIndex]; // Retrieving active question item data
  activeQuestionCard.innerHTML = ""; // Clearing previous question nodes
  // Invoke helper function to update question progress and score indicator
  updateScoreIndicator();
  const pct = ((activeQuestionIndex + 1) / generatedQuizData.length) * 100; // Computing progress bar fill percentage
  progressBarFill.style.width = `${pct}%`; // Updating progress bar element width value
  const meta = document.createElement("div"); // Creating metadata label element node
  meta.className = "quiz-meta"; // Applying metadata CSS styling class
  meta.textContent = item.unit_title; // Setting parent course title
  activeQuestionCard.appendChild(meta); // Appending metadata element into the question block
  const questionText = document.createElement("p"); // Creating paragraph element node for the question text
  questionText.className = "question-text"; // Applying question text CSS styling class
  questionText.textContent = item.question; // Setting question text value
  activeQuestionCard.appendChild(questionText); // Appending question text into the question block
  // Create a new options list wrapper element
  const optionsList = document.createElement("div");
  // Set options list class name
  optionsList.className = "options-list";
  // Get recorded answer for the active question
  const recordedAnswer = userAnswers[activeQuestionIndex];
  // Iterating through question choices array
  item.options.forEach((option) => {
    // Creating choice item element node
    const optionItem = document.createElement("div");
    // Applying choice item default CSS styling class
    optionItem.className = "option-item";
    // Create text span to hold option text content
    const textSpan = document.createElement("span");
    // Set class name on the text span
    textSpan.className = "option-text";
    // Set option text value
    textSpan.textContent = option;
    // Append the text span to the option item
    optionItem.appendChild(textSpan);
    // If the option matches the user's previously recorded answer
    if (option === recordedAnswer) {
      // Mark as selected
      optionItem.classList.add("selected");
      // If the option is correct
      if (option === item.correct_answer) {
        // Mark option correct green
        optionItem.classList.add("correct");
        // Append correct checkmark icon
        appendIcon(optionItem, "correct");
      // If the option is incorrect
      } else {
        // Mark option incorrect red
        optionItem.classList.add("incorrect");
        // Append incorrect crossmark icon
        appendIcon(optionItem, "incorrect");
      // Closing brace of correct/incorrect validation block
      }
    // If user already answered wrong, outline the correct answer without icon
    } else if (recordedAnswer !== null && option === item.correct_answer) {
      // Highlight the correct answer green
      optionItem.classList.add("correct");
    // Closing brace of recorded answer checking block
    }
    // Attaching click listener on choice item
    optionItem.addEventListener("click", () => {
      // Prevent changing selection if user already answered
      if (userAnswers[activeQuestionIndex] !== null) return;
      // Scan and clear selection classes and icons on all choice elements in the list
      Array.from(optionsList.children).forEach((child) => {
        // Remove selected highlighting class
        child.classList.remove("selected");
        // Remove correct highlighting class
        child.classList.remove("correct");
        // Remove incorrect highlighting class
        child.classList.remove("incorrect");
        // Select any existing icon element
        const icon = child.querySelector(".option-icon");
        // If an icon exists
        if (icon) {
          // Remove the icon element
          icon.remove();
        // Closing brace of icon existence checking
        }
      // Closing brace of child clear iterator function
      });
      // Mark clicked item as selected
      optionItem.classList.add("selected");
      // Saving user answer string to state array
      userAnswers[activeQuestionIndex] = option;
      // Evaluating correctness check
      const isCorrect = option === item.correct_answer;
      // If chosen option matches correct answer value
      if (isCorrect) {
        // Highlight chosen option green
        optionItem.classList.add("correct");
        // Append checkmark icon
        appendIcon(optionItem, "correct");
        // Play synthesized correct chime sound effect
        soundController.playCorrect();
      // Fallback if chosen option is incorrect
      } else {
        // Highlight chosen option red
        optionItem.classList.add("incorrect");
        // Append crossmark icon
        appendIcon(optionItem, "incorrect");
        // Scan options to highlight correct answer
        Array.from(optionsList.children).forEach((child) => {
          // Check if child text matches correct answer
          if (child.querySelector(".option-text").textContent === item.correct_answer) {
            // Outline correct answer green without icon
            child.classList.add("correct");
          // Closing brace of child match check
          }
        // Closing brace of options iteration
        });
        // Play synthesized incorrect buzzer sound effect
        soundController.playIncorrect();
      // Closing brace of correct/incorrect verification block
      }
      // Invoke helper function to update question progress and score indicator
      updateScoreIndicator();
      // Find the explanation element on the active question card
      let explanation = activeQuestionCard.querySelector(".explanation-panel");
      // Check if the explanation element does not exist yet
      if (!explanation) {
        // Create a new details element for the explanation
        explanation = document.createElement("details");
        // Assign the explanation-panel class name to the element
        explanation.className = "explanation-panel";
        // Append the explanation details element to the active question card
        activeQuestionCard.appendChild(explanation);
      // End the check for explanation panel existence
      }
      // Set the inner HTML structure containing the summary toggle and details content
      explanation.innerHTML = `<summary class="explanation-summary">Explanation & Source</summary><div class="explanation-content"><strong>Explanation:</strong> ${item.explanation}<br><br><strong>Source:</strong> <a href="${item.source_url}" target="_blank">${item.unit_title}</a></div>`;
      // Expand the explanation panel by default
      explanation.open = true;
      // Find the summary element inside the explanation panel
      const summary = explanation.querySelector(".explanation-summary");
      // Attach click event listener to the summary element
      summary.addEventListener("click", () => {
        // Check if the explanation panel is currently collapsed before toggling
        if (!explanation.open) {
          // Defer the scroll execution to allow DOM layout updates to finish
          setTimeout(() => {
            // Scroll the document window smoothly to the absolute bottom of the page
            window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
          // Specify the fifty millisecond delay duration for the timeout trigger
          }, 50);
        // Close the conditional block checking explanation state
        }
      // Close the click event listener callback block
      });
      // Sync the visibility states and labels of player controls
      updatePlayerControls();
    // Closing brace of click handler callback function
    });
    // Appending choice item into the options list
    optionsList.appendChild(optionItem);
  // Closing brace of choices list iterator function
  });
  // Appending options list into the question block
  activeQuestionCard.appendChild(optionsList);
  // Verify if a selection has already been saved for the current question
  if (recordedAnswer !== null) {
    // Instantiate a new details element for the explanation panel
    const explanation = document.createElement("details");
    // Assign the explanation panel class to the newly created element
    explanation.className = "explanation-panel";
    // Set the inner HTML structure containing the summary toggle and details content
    explanation.innerHTML = `<summary class="explanation-summary">Explanation & Source</summary><div class="explanation-content"><strong>Explanation:</strong> ${item.explanation}<br><br><strong>Source:</strong> <a href="${item.source_url}" target="_blank">${item.unit_title}</a></div>`;
    // Append the explanation details element to the active question card
    activeQuestionCard.appendChild(explanation);
    // Expand the explanation panel by default
    explanation.open = true;
    // Find the summary element inside the explanation panel
    const summary = explanation.querySelector(".explanation-summary");
    // Attach click event listener to the summary element
    summary.addEventListener("click", () => {
      // Check if the explanation panel is currently collapsed before toggling
      if (!explanation.open) {
        // Defer the scroll execution to allow DOM layout updates to finish
        setTimeout(() => {
          // Scroll the document window smoothly to the absolute bottom of the page
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
        // Specify the fifty millisecond delay duration for the timeout trigger
        }, 50);
      // Close the conditional block checking explanation state
      }
    // Close the click event listener callback block
    });
  // End of the answered check block
  }
  // Synchronize player controls visibility and actions
  updatePlayerControls();
} // Terminating renderActiveQuestion function
function updatePlayerControls() { // Syncs player prev/next controls state depending on current position
  prevQuestionBtn.disabled = activeQuestionIndex === 0; // Disable previous button on question index 0
  const isLastQuestion = activeQuestionIndex === generatedQuizData.length - 1; // Evaluating if active question is final
  const recordedAnswer = userAnswers[activeQuestionIndex]; // Checking if question is answered to block skip
  if (recordedAnswer === null) { // If user hasn't selected an option yet
    nextQuestionBtn.disabled = true; // Disable Next button to prevent skipping questions without answering
  } else { // If user has answered
    nextQuestionBtn.disabled = false; // Enable Next button to proceed
  } // End skip verification checks
  if (isLastQuestion) { // If on the final question item
    nextQuestionBtn.textContent = "Finish & See Score"; // Set next button label to Finish options
  } else { // Fallback if not on the final question
    nextQuestionBtn.textContent = "Next"; // Set next button label to Next options
  } // End index evaluation check
} // Terminating updatePlayerControls function
prevQuestionBtn.addEventListener("click", () => { // Binding click listener to previous button
  if (activeQuestionIndex > 0) { // Verify if index is above zero
    activeQuestionIndex--; // Decrement active question pointer index
    renderActiveQuestion(); // Re-render active question node
  } // End boundary check
}); // Terminating prevQuestionBtn click event listener
nextQuestionBtn.addEventListener("click", () => { // Binding click listener to next button
  const isLastQuestion = activeQuestionIndex === generatedQuizData.length - 1; // Evaluating if active question is final
  if (isLastQuestion) { // If user clicked finish on the final question
    showSummary(); // Render and show score summary screen
  } else { // Fallback if not on final question
    activeQuestionIndex++; // Increment active question pointer index
    renderActiveQuestion(); // Re-render next active question node
  } // End index evaluation check
}); // Terminating nextQuestionBtn click event listener
// Helper function to launch full-screen canvas confetti animation
function launchConfetti() {
  // Create a canvas element dynamically
  const canvas = document.createElement("canvas");
  // Set ID on the canvas element to identify it for removal
  canvas.id = "confetti-canvas";
  // Set position to absolute to overlay the screen
  canvas.style.position = "fixed";
  // Anchor the canvas element to the absolute top position
  canvas.style.top = "0";
  // Anchor the canvas element to the absolute left position
  canvas.style.left = "0";
  // Span canvas element full viewport width dimensions
  canvas.style.width = "100%";
  // Span canvas element full viewport height dimensions
  canvas.style.height = "100%";
  // Ensure the canvas overlay sits on top of all interface elements
  canvas.style.zIndex = "9999";
  // Ignore any click or mouse interactions on the canvas overlay
  canvas.style.pointerEvents = "none";
  // Append the canvas overlay to the active document body element
  document.body.appendChild(canvas);
  // Retrieve 2D drawing context of the canvas overlay
  const ctx = canvas.getContext("2d");
  // Match canvas rendering width dimension to active window width
  canvas.width = window.innerWidth;
  // Match canvas rendering height dimension to active window height
  canvas.height = window.innerHeight;
  // Array holding list of active confetti particle structures
  const particles = [];
  // Configuration containing possible confetti colors
  const colors = ["#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6", "#ef4444"];
  // Set count of confetti particles to spawn
  const particleCount = 150;
  // Populate the array with dynamic confetti particle items
  for (let i = 0; i < particleCount; i++) {
    // Add a new particle object structure
    particles.push({
      // Set random initial horizontal coordinate offset
      x: Math.random() * canvas.width,
      // Set initial vertical coordinate offset above screen boundary
      y: Math.random() * canvas.height - canvas.height,
      // Set horizontal fall speed scale factor
      vx: Math.random() * 4 - 2,
      // Set vertical fall speed scale factor
      vy: Math.random() * 5 + 3,
      // Assign random color selection index from configurations array
      color: colors[Math.floor(Math.random() * colors.length)],
      // Set random confetti particle rendering radius width size
      r: Math.random() * 4 + 4,
      // Set random initial rotation velocity angle value
      rotation: Math.random() * 360,
      // Set random rotation arpeggio increment offset value
      rotationSpeed: Math.random() * 4 - 2
    // Closing brace of particle insertion
    });
  // End of initialization loop
  }
  // Store start timestamp offset in memory
  const startTime = Date.now();
  // Animation frame update arpeggio logic function
  function update() {
    // Clear canvas drawing viewport boundary on every arpeggio tick
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Iterate over list of particles arpeggio items
    particles.forEach((p) => {
      // Apply horizontal movement scale value
      p.x += p.vx;
      // Apply vertical arpeggio falling movement value
      p.y += p.vy;
      // Apply angle rotation changes
      p.rotation += p.rotationSpeed;
      // Check if the particle has fallen off the bottom of the screen
      if (p.y - p.r > canvas.height) {
        // Reset vertical position to be above the screen
        p.y = -p.r;
        // Assign a new random horizontal position
        p.x = Math.random() * canvas.width;
      // End of off-screen reset block
      }
      // Draw path with fill on the canvas overlay
      ctx.save();
      // Move context matrix pivot to particle coordinates
      ctx.translate(p.x, p.y);
      // Rotate drawing context using particle angle
      ctx.rotate((p.rotation * Math.PI) / 180);
      // Set color property value
      ctx.fillStyle = p.color;
      // Draw rectangular confetti piece shape
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      // Restore drawing context matrix configuration state
      ctx.restore();
    // End particle iteration loop
    });
    // Check if the canvas element is still connected to the DOM
    if (document.getElementById("confetti-canvas")) {
      // Continue update animation loops
      requestAnimationFrame(update);
    // End of active canvas check
    }
  // Terminating update arpeggio framework function
  }
  // Launch the animation arpeggio update loops
  update();
// Terminating launchConfetti helper function
}
// Core dashboard renderer to display final quiz results
function showSummary() {
  let correctCount = 0; // Initializing accumulator for correct selections
  generatedQuizData.forEach((item, idx) => { // Scanning user selections array
    if (userAnswers[idx] === item.correct_answer) { // If user answer matches correct answer value
      correctCount++; // Increment correct count accumulator
    } // End correct match checks
  }); // Terminating scanner loop
  const total = generatedQuizData.length; // Calculating total count of quiz questions
  const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0; // Computing percentage score
  // Check if the user achieved a perfect score of 100 percent
  if (percentage === 100) {
    // Trigger triumphant fanfare sound arpeggio
    soundController.playFanfare();
    // Trigger full screen canvas confetti animation
    launchConfetti();
  // Close the perfect score check block
  }
  correctScore.textContent = correctCount; // Setting ratio numerator text
  totalQuestionsCount.textContent = total; // Setting ratio denominator text
  percentScore.textContent = `${percentage}%`; // Setting percentage label text value
  const wizardCard = document.getElementById("wizardCard"); // Referencing main card element node
  wizardCard.style.setProperty("--score-percent", `${percentage}%`); // Setting percentage CSS variable for conic donut gradient
  if (percentage === 100) { // If score is perfect (100%)
    ratingTitle.textContent = "🎉 Outstanding Performance! 🏆"; // Set heading feedback title with festive emojis
    ratingFeedback.textContent = "🥳 Excellent job! You have fully mastered these SAP learning modules. 🌟"; // Set guide message with festive emojis
  } else if (percentage >= 80) { // If score is excellent (80% or higher)
    ratingTitle.textContent = "Outstanding Performance!"; // Set heading feedback title
    ratingFeedback.textContent = "Excellent job! You have fully mastered these SAP learning modules."; // Set guide message
  } else if (percentage >= 50) { // If score is average (50% to 79%)
    ratingTitle.textContent = "Good Effort!"; // Set heading feedback title
    ratingFeedback.textContent = "Great attempt. Review the explanations below to patch your knowledge gaps."; // Set guide message
  } else { // Fallback if score is poor (below 50%)
    ratingTitle.textContent = "Keep Practicing!"; // Set heading feedback title
    ratingFeedback.textContent = "Read the unit outline and explanations carefully, then try retaking the quiz."; // Set guide message
  } // End score evaluation check
  quizReviewList.innerHTML = ""; // Clearing previous review list elements
  generatedQuizData.forEach((item, idx) => { // Iterating through quiz questions list to build review logs
    const isCorrect = userAnswers[idx] === item.correct_answer; // Evaluating correctness check
    const reviewItem = document.createElement("div"); // Creating wrap container element for review panel
    reviewItem.className = "review-item"; // Applying review panel CSS styling class
    const header = document.createElement("div"); // Creating header container element for question and badge
    header.className = "review-question-header"; // Applying header CSS styling class
    const title = document.createElement("h4"); // Creating heading element for question text
    title.textContent = `${item.unit_title} | Q${idx + 1}: ${item.question}`; // Setting question index and text value
    header.appendChild(title); // Appending question text into header
    const badge = document.createElement("span"); // Creating correctness badge element node
    badge.className = `correctness-badge ${isCorrect ? "correct" : "incorrect"}`; // Setting badge styles classes dynamically
    badge.textContent = isCorrect ? "Correct" : "Incorrect"; // Setting badge label value
    header.appendChild(badge); // Appending badge to header container
    reviewItem.appendChild(header); // Appending header to review item wrap container
    const grid = document.createElement("div"); // Creating comparison grid block node
    grid.className = "review-answers-grid"; // Applying answers comparison CSS styling class
    const userLine = document.createElement("div"); // Creating container for user's selection display
    userLine.className = `review-answer-line user-answer ${isCorrect ? "correct" : "incorrect"}`; // Setting comparison text styles class name dynamically
    userLine.innerHTML = `<strong>Your Answer:</strong> ${userAnswers[idx] || "Unanswered"}`; // Injecting user's selection label text
    grid.appendChild(userLine); // Appending user selection line to comparison grid
    if (!isCorrect) { // If user answer was incorrect, display correct answer line
      const correctLine = document.createElement("div"); // Creating container for correct answer display
      correctLine.className = "review-answer-line correct-answer"; // Applying correct answer label CSS class
      correctLine.innerHTML = `<strong>Correct Answer:</strong> ${item.correct_answer}`; // Injecting correct answer text value
      grid.appendChild(correctLine); // Appending correct answer line to comparison grid
    } // End correct answer line insertion verification
    reviewItem.appendChild(grid); // Appending comparison grid block to review panel
    // Instantiate a new details element for the review explanation panel
    const explanation = document.createElement("details");
    // Assign the explanation panel class name to the element
    explanation.className = "explanation-panel";
    // Set the inner HTML structure containing the summary toggle and details content
    explanation.innerHTML = `<summary class="explanation-summary">Explanation & Source</summary><div class="explanation-content"><strong>Explanation:</strong> ${item.explanation}<br><br><strong>Source:</strong> <a href="${item.source_url}" target="_blank">${item.unit_title}</a></div>`;
    // Append the explanation details element to the review item container
    reviewItem.appendChild(explanation);
    // Expand the explanation panel by default
    explanation.open = true;
    // Append the completed review item to the quiz review container list
    quizReviewList.appendChild(reviewItem);
  // End of the review items iterator loop callback
  });
  goToStep(4); // Moving to step 4 score summary screen
} // Terminating showSummary function
retakeQuizBtn.addEventListener("click", () => { // Binding click listener to retake quiz button
  if (generatedQuizData && generatedQuizData.length > 0) { // Checking if valid generated questions exist
    initQuizPlayer(generatedQuizData); // Re-initialize the player with the same questions
    goToStep(3); // Moving back to step 3 quiz player screen
  } // End verification checks
}); // Terminating retakeQuizBtn click event listener
startNewQuizBtn.addEventListener("click", () => { // Binding click listener to start new quiz button
  generatedQuizData = null; // Resetting global quiz questions array in memory
  userAnswers = []; // Resetting global user selections array for the active quiz
  activeQuestionIndex = 0; // Resetting active question pointer index to first question
  goToStep(2); // Take the user back to Step 2 configure settings step
}); // Terminating startNewQuizBtn click event listener
muteToggle.addEventListener("click", () => { // Binding click listener to mute toggle button
  soundController.setMuted(!soundController.muted); // Toggle the mute state in sound controller
  muteToggle.textContent = soundController.muted ? "🔇" : "🔊"; // Update the toggle button icon depending on state
}); // Terminating muteToggle click event listener
volumeSlider.addEventListener("input", (e) => { // Binding input listener to volume slider input
  const val = parseFloat(e.target.value); // Retrieve slider value as a float number
  soundController.setVolume(val); // Update the volume level in sound controller
  if (val > 0 && soundController.muted) { // If slider volume is positive but controller is muted
    soundController.setMuted(false); // Auto unmute the controller
    muteToggle.textContent = "🔊"; // Set mute toggle button icon to audio unmuted state
  } else if (val === 0 && !soundController.muted) { // If slider volume is zero but controller is unmuted
    soundController.setMuted(true); // Auto mute the controller
    muteToggle.textContent = "🔇"; // Set mute toggle button icon to audio muted state
  } // End volume value condition checks
}); // Terminating volumeSlider input event listener
// Bind click event listener to the quit quiz button
quitQuizBtn.addEventListener("click", () => {
  // Clear the generated quiz data from memory
  generatedQuizData = null;
  // Clear user answered questions list
  userAnswers = [];
  // Reset active question index to first question
  activeQuestionIndex = 0;
  // Return to step 2 configure settings screen
  goToStep(2);
  // End of quitQuizBtn click handler callback
});
// Asynchronous helper function to fetch selected course content text from backend
async function fetchSelectedCourseContent() {
  // Query all checked lesson checkboxes in the outline tree
  const lessonCheckboxes = Array.from(courseOutlineTree.querySelectorAll(".lesson-chk:checked"));
  // Map checkboxes to get their value URLs
  const rawUnits = lessonCheckboxes.map(chk => chk.value);
  // Check if no lessons are selected
  if (rawUnits.length === 0) {
    // Show a validation error status message
    showStatus("Please select at least one lesson before exporting.", "error");
    // Return null to signify validation failure
    return null;
    // End of selected lessons validation check
  }
  // Disable configuration input elements during fetch
  setConfigurationsDisabled(true);
  // Show standard loading message with spinner
  showStatus('<div class="loader-spinner"></div><p>Fetching course contents for export... Please wait.</p>', "loading");
  // Prepare fetch request payload with unit IDs and session cookie
  const payload = {
    // Inject selected unit inputs
    unit_ids: rawUnits,
    // Inject session cookie value
    sap_session_cookie: sapCookie.value
    // End of payload object
  };
  // Try block to perform fetch call and parse response
  try {
    // Call backend endpoint to fetch course content details
    const response = await fetch("/api/fetch-course-content", {
      // Set method to POST
      method: "POST",
      // Set JSON request header content type
      headers: { "Content-Type": "application/json" },
      // Convert payload object to JSON string
      body: JSON.stringify(payload)
      // End of fetch options object
    });
    // Parse response body as JSON
    const data = await response.json();
    // Check if fetch was successful
    if (data.success) {
      // Hide the loader status container
      statusContainer.classList.add("hidden");
      // Return the list of course content objects
      return data.content;
      // If backend returned success is false
    } else {
      // Show backend error status message to user
      showStatus(`Error: ${data.error}`, "error");
      // Return null on logical backend error
      return null;
      // End of success check block
    }
    // Catch block for network or parsing errors
  } catch (error) {
    // Show communication error message to user
    showStatus(`Failed to communicate with local server: ${error.message}`, "error");
    // Return null on exception catch
    return null;
    // End of try-catch block
  // Finally block to execute cleanups and re-enable inputs
  } finally {
    // Re-enable configuration input elements
    setConfigurationsDisabled(false);
    // End of finally block
  }
  // End of fetchSelectedCourseContent function
}
// Bind click event listener to the JSON export button
exportJsonBtn.addEventListener("click", async () => {
  // Fetch the selected course content using our helper function
  const content = await fetchSelectedCourseContent();
  // Check if content was successfully retrieved
  if (content) {
    // Retrieve the course title from the sidebar header element
    const courseTitle = courseTitleHeader.textContent.trim();
    // Prepare the JSON export data object containing title and lessons list
    const exportData = {
      // Store the course title in the exported object
      course_title: courseTitle,
      // Store the lessons list in the exported object
      lessons: content
      // End of export data object
    };
    // Convert the export data object to a formatted JSON string
    const jsonString = JSON.stringify(exportData, null, 2);
    // Create a new blob containing the JSON string with JSON mime type
    const blob = new Blob([jsonString], { type: "application/json" });
    // Create a temporary link element to trigger the download programmatically
    const link = document.createElement("a");
    // Create an object URL pointing to the blob data
    link.href = URL.createObjectURL(blob);
    // Construct and assign download file name using course title and json extension
    link.download = `course_content_${courseTitle.replace(/[^a-z0-9_-]/gi, "_")}.json`;
    // Click the temporary link programmatically to start the file download
    link.click();
    // End of content verification check
  }
  // End of exportJsonBtn click handler callback
});
// Bind click event listener to the Text export button
exportTextBtn.addEventListener("click", async () => {
  // Fetch the selected course content using our helper function
  const content = await fetchSelectedCourseContent();
  // Check if content was successfully retrieved
  if (content) {
    // Retrieve the course title from the sidebar header element
    const courseTitle = courseTitleHeader.textContent.trim();
    // Initialize array containing course title header lines
    let textParts = [
      // Add the title of the course
      `Course: ${courseTitle}`,
      // Add the generation/source attribution line
      "Exported from SAP Learning Journey Quiz Generator",
      // Add blank separation line
      ""
      // End of initial textParts array elements
    ];
    // Iterate through each fetched lesson object
    content.forEach((lesson) => {
      // Add section divider with equal signs
      textParts.push("================================================================================");
      // Add the lesson title header line
      textParts.push(`Lesson: ${lesson.title}`);
      // Add section divider with equal signs
      textParts.push("================================================================================");
      // Add the actual text content of the lesson
      textParts.push(lesson.text);
      // Add blank separation line after lesson text
      textParts.push("");
      // End of lesson iteration callback
    });
    // Join the accumulated lines with newline characters
    const textString = textParts.join("\n");
    // Create a new blob containing plain text with UTF-8 character encoding
    const blob = new Blob([textString], { type: "text/plain;charset=utf-8" });
    // Create a temporary link element to trigger the download programmatically
    const link = document.createElement("a");
    // Create an object URL pointing to the blob data
    link.href = URL.createObjectURL(blob);
    // Construct and assign download file name using course title and text extension
    link.download = `course_content_${courseTitle.replace(/[^a-z0-9_-]/gi, "_")}.txt`;
    // Click the temporary link programmatically to start the file download
    link.click();
    // End of content verification check
  }
  // End of exportTextBtn click handler callback
});
// Bind click event listener to the PDF export button
exportPdfBtn.addEventListener("click", async () => {
  // Fetch the selected course content using our helper function
  const content = await fetchSelectedCourseContent();
  // Check if content was successfully retrieved
  if (content) {
    // Retrieve the course title from the sidebar header element
    const courseTitle = courseTitleHeader.textContent.trim();
    // Open a new browser window/tab to construct the print layout
    const printWindow = window.open("", "_blank");
    // Initialize an array of HTML text lines for the print document
    let htmlParts = [
      // Add standard HTML document opening tags
      "<!DOCTYPE html>",
      // Add root HTML opening tag
      "<html>",
      // Add document head section opening tag
      "<head>",
      // Add standard UTF-8 charset meta tag
      '<meta charset="utf-8">',
      // Add dynamic page title matching course name
      `<title>${courseTitle}</title>`,
      // Add Google Fonts preconnect link
      '<link rel="preconnect" href="https://fonts.googleapis.com">',
      // Add Google Fonts static preconnect link
      '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
      // Load Outfit font styles from Google Fonts
      '<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap" rel="stylesheet">',
      // Add CSS styling definitions block opening tag
      "<style>",
      // Define styles for body element print layouts
      "body { font-family: 'Outfit', sans-serif; color: #0f172a; line-height: 1.6; padding: 2rem; max-width: 800px; margin: 0 auto; background-color: #ffffff; }",
      // Define styles for page main title
      "h1 { font-size: 2.2rem; font-weight: 800; margin-bottom: 0.5rem; color: #005DE5; border-bottom: 2px solid #005DE5; padding-bottom: 0.5rem; }",
      // Define styles for course metadata subtext
      ".course-meta { font-size: 1rem; color: #64748b; margin-bottom: 2rem; }",
      // Define styles for individual lesson section spacing
      ".lesson-section { margin-bottom: 3rem; page-break-inside: avoid; }",
      // Define styles for lesson title header
      ".lesson-title { font-size: 1.5rem; font-weight: 600; margin-bottom: 1rem; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.25rem; }",
      // Define styles for lesson plain text wrapper
      ".lesson-text { font-size: 1rem; color: #334155; white-space: pre-wrap; }",
      // Add media print specific rules for paging
      "@media print { body { padding: 0; } .lesson-section { page-break-after: always; } .lesson-section:last-child { page-break-after: avoid; } }",
      // Add CSS styling definitions block closing tag
      "</style>",
      // Add document head section closing tag
      "</head>",
      // Add body section opening tag
      "<body>",
      // Add main course title heading
      `<h1>${courseTitle}</h1>`,
      // Add generation attribution metadata block
      '<div class="course-meta">Exported from SAP Learning Journey Quiz Generator</div>'
      // End of initial htmlParts array elements
    ];
    // Iterate through each fetched lesson object
    content.forEach((lesson) => {
      // Add lesson section wrap opening tag
      htmlParts.push('<div class="lesson-section">');
      // Add lesson title block
      htmlParts.push(`<div class="lesson-title">${lesson.title}</div>`);
      // Add lesson text block with text contents
      htmlParts.push(`<div class="lesson-text">${lesson.text}</div>`);
      // Add lesson section wrap closing tag
      htmlParts.push("</div>");
      // End of lesson HTML building callback
    });
    // Add print trigger script opening tag
    htmlParts.push("<script>");
    // Set load listener callback function to start print dialog immediately after page load
    htmlParts.push("window.onload = function() { window.print(); };");
    // Add print trigger script closing tag
    htmlParts.push("</script>");
    // Add body section closing tag
    htmlParts.push("</body>");
    // Add root HTML closing tag
    htmlParts.push("</html>");
    // Join the HTML string lines with newline characters
    const htmlString = htmlParts.join("\n");
    // Write the complete HTML string content to the new print window document
    printWindow.document.write(htmlString);
    // Close the document stream to trigger rendering
    printWindow.document.close();
    // End of content verification check
  }
  // End of exportPdfBtn click handler callback
});
// Bind click event listener to the focus mode toggle button
focusToggleBtn.addEventListener("click", () => {
  // Toggle focus-mode-active class on the document body
  document.body.classList.toggle("focus-mode-active");
  // Check if focus mode is now active on the page
  const isActive = document.body.classList.contains("focus-mode-active");
  // Update toggle button text to exit focus or enter focus depending on active state
  focusToggleBtn.textContent = isActive ? "🎯 Exit Focus" : "🎯 Focus Mode";
  // End of focusToggleBtn click handler callback
});
// Asynchronously fetches and displays the list of supported Gemini models
async function loadAvailableModels() {
  // Construct the payload to send to the models route
  const payload = {
    // Inject the Gemini API key value from the UI field
    gemini_api_key: geminiApiKey.value
  };
  
  // Show loading state on button
  if (loadModelsBtn) loadModelsBtn.textContent = "Loading...";

  // Start try block to handle network errors during models loading
  try {
    // Send POST request to models endpoint with payload
    const response = await fetch("/api/models", {
      // Set post method
      method: "POST",
      // Set content type header to JSON
      headers: { "Content-Type": "application/json" },
      // Convert payload object to JSON string
      body: JSON.stringify(payload)
    });
    // Deserialize JSON response data
    const data = await response.json();
    // If the fetch was successful
    if (data.success && data.models.length > 0) {
      // Clear existing options from the dropdown list
      geminiModel.innerHTML = "";
      // Hardcoded list of models matching the screenshot, using a pipe to encode thinking level
      const hardcodedModels = [
        { id: "gemini-3.5-flash|MEDIUM", name: "Gemini 3.5 Flash (Medium)" },
        { id: "gemini-3.5-flash|HIGH", name: "Gemini 3.5 Flash (High)" },
        { id: "gemini-3.5-flash|LOW", name: "Gemini 3.5 Flash (Low)" },
        { id: "gemini-3.1-pro-preview|LOW", name: "Gemini 3.1 Pro (Low)" },
        { id: "gemini-3.1-pro-preview|HIGH", name: "Gemini 3.1 Pro (High)" }
      ];

      // Iterate through each hardcoded model option
      hardcodedModels.forEach((model) => {
        // Create a new option DOM element
        const option = document.createElement("option");
        // Set the value attribute to the model identifier
        option.value = model.id;
        // Set the option label display text
        option.textContent = model.name;
        // Add the option to the dropdown select list
        geminiModel.appendChild(option);
      // Closing brace of models iteration loop
      });
      
      // Swap UI mode to show model select
      geminiKeyWrapper.classList.add("hidden");
      geminiModelWrapper.classList.remove("hidden");
      
    // Handle logical failures in models lookup
    } else {
      // Clear existing options from the dropdown list
      geminiModel.innerHTML = "";
      // Create a placeholder option element
      const option = document.createElement("option");
      // Set empty string value
      option.value = "";
      // Set helper text prompting user to input API Key
      option.textContent = data.error || "Failed to load models. Try again.";
      // Append helper option to the select dropdown list
      geminiModel.appendChild(option);
      showStatus(data.error || "Failed to load models", "error");
    // Closing brace of success check
    }
  // Catch network communication errors
  } catch (error) {
    // Clear existing options from the dropdown list
    geminiModel.innerHTML = "";
    // Create error helper option element
    const option = document.createElement("option");
    // Set empty string value
    option.value = "";
    // Set error helper label prompting user to input key
    option.textContent = "Enter API Key to load models...";
    // Append helper option to dropdown list
    geminiModel.appendChild(option);
    showStatus(`Failed to load models: ${error.message}`, "error");
  // Closing brace of try-catch block
  } finally {
    // Restore loading button state
    if (loadModelsBtn) loadModelsBtn.textContent = "Load";
  }
// Terminating loadAvailableModels function
}

// Bind click event listener to the load models button
loadModelsBtn.addEventListener("click", () => {
  loadAvailableModels();
});

// Bind change event listener to Gemini API key input to dynamically update model list (allow 'Enter' key submission implicitly)
geminiApiKey.addEventListener("change", () => {
  loadAvailableModels();
});

// Bind click event listener to the change key button
changeKeyBtn.addEventListener("click", () => {
  // Swap UI mode to show key input
  geminiModelWrapper.classList.add("hidden");
  geminiKeyWrapper.classList.remove("hidden");
  // Optional: clear current models list
  geminiModel.innerHTML = '<option value="">Loading models...</option>';
});
goToStep(1); // Initialize the application by loading step 1 screen on startup
