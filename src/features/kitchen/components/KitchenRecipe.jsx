
import { useEffect, useRef, useState } from "react";

function formatTimerTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default function KitchenRecipe({ meal, onBack }) {
  const ingredients = meal.meal_ingredients ?? [];

  const shoppingIngredients = ingredients.filter(
    (item) => item.ingredient_type !== "pantry"
  );

  const pantryIngredients = ingredients.filter(
    (item) => item.ingredient_type === "pantry"
  );

  const instructions = meal.instructions ?? [];

  const [cookingMode, setCookingMode] = useState(false);
  const [cookingStep, setCookingStep] = useState(0);

  const [timerMinutes, setTimerMinutes] = useState("5");
  const [timerSeconds, setTimerSeconds] = useState("0");
  const [timerRemainingSeconds, setTimerRemainingSeconds] = useState(300);
  const [timerEndTime, setTimerEndTime] = useState(null);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);

  const timerAudioContext = useRef(null);

  function renderIngredients(items) {
    if (!items.length) {
      return <p className="kitchen-muted">None added.</p>;
    }

    return (
      <ul className="kitchen-ingredient-list">
        {items.map((ingredient) => (
          <li key={ingredient.id}>
            <span className="kitchen-ingredient-name">
              {ingredient.name}
            </span>
            {(ingredient.quantity || ingredient.unit) && (
              <span className="kitchen-ingredient-amount">
                {[ingredient.quantity, ingredient.unit]
                  .filter(Boolean)
                  .join(" ")}
              </span>
            )}
          </li>
        ))}
      </ul>
    );
  }

  function updateTimerDuration(minutes, seconds) {
    const safeMinutes = String(
      Math.max(0, Math.min(999, Number(minutes) || 0))
    );
    const safeSeconds = String(
      Math.max(0, Math.min(59, Number(seconds) || 0))
    );

    setTimerMinutes(safeMinutes);
    setTimerSeconds(safeSeconds);
    setTimerRemainingSeconds(
      Number(safeMinutes) * 60 + Number(safeSeconds)
    );
    setTimerFinished(false);
  }

  function startOrResumeTimer() {
    const selectedDuration =
      (Number(timerMinutes) || 0) * 60 +
      (Number(timerSeconds) || 0);

    const duration =
      timerRemainingSeconds <= 0 || timerFinished
        ? selectedDuration
        : timerRemainingSeconds;

    if (duration <= 0) return;

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!timerAudioContext.current && AudioContextClass) {
      try {
        timerAudioContext.current = new AudioContextClass();
      } catch (error) {
        console.info("Timer sound is unavailable:", error?.message || error);
      }
    }

    if (timerAudioContext.current?.state === "suspended") {
      timerAudioContext.current.resume().catch(() => {});
    }

    setTimerRemainingSeconds(duration);
    setTimerFinished(false);
    setTimerEndTime(Date.now() + duration * 1000);
    setTimerRunning(true);
  }

  function pauseTimer() {
    if (timerEndTime) {
      setTimerRemainingSeconds(
        Math.max(0, Math.ceil((timerEndTime - Date.now()) / 1000))
      );
    }

    setTimerRunning(false);
    setTimerEndTime(null);
  }

  function resetTimer() {
    const duration =
      (Number(timerMinutes) || 0) * 60 +
      (Number(timerSeconds) || 0);

    setTimerRunning(false);
    setTimerEndTime(null);
    setTimerRemainingSeconds(duration);
    setTimerFinished(false);
  }

  function stopTimerForExit() {
    const duration =
      (Number(timerMinutes) || 0) * 60 +
      (Number(timerSeconds) || 0);

    setTimerRunning(false);
    setTimerEndTime(null);
    setTimerRemainingSeconds(duration);
    setTimerFinished(false);
  }

  function closeRecipe() {
    stopTimerForExit();
    setCookingMode(false);
    setCookingStep(0);
    onBack();
  }

  useEffect(() => {
    if (!timerRunning || !timerEndTime) return undefined;

    const updateRemainingTime = () => {
      const remaining = Math.max(
        0,
        Math.ceil((timerEndTime - Date.now()) / 1000)
      );

      setTimerRemainingSeconds(remaining);

      if (remaining === 0) {
        setTimerRunning(false);
        setTimerEndTime(null);
        setTimerFinished(true);

        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate([250, 120, 250]);
        }
      }
    };

    updateRemainingTime();
    const intervalId = window.setInterval(updateRemainingTime, 250);

    return () => window.clearInterval(intervalId);
  }, [timerRunning, timerEndTime]);

  // Keep ringing until Reset is pressed or the recipe is exited.
  useEffect(() => {
    if (!timerFinished) return undefined;

    const audio = timerAudioContext.current;
    if (!audio || audio.state !== "running") return undefined;

    const playBeep = () => {
      try {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();

        oscillator.type = "sine";
        oscillator.frequency.value = 880;

        gain.gain.setValueAtTime(0.0001, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.18,
          audio.currentTime + 0.02
        );
        gain.gain.exponentialRampToValueAtTime(
          0.0001,
          audio.currentTime + 0.5
        );

        oscillator.connect(gain);
        gain.connect(audio.destination);

        oscillator.start();
        oscillator.stop(audio.currentTime + 0.52);
      } catch (error) {
        console.info("Timer sound is unavailable:", error?.message || error);
      }
    };

    playBeep();
    const intervalId = window.setInterval(playBeep, 1200);

    return () => window.clearInterval(intervalId);
  }, [timerFinished]);

  // Keep the screen awake while Cooking Mode is active, where supported.
  useEffect(() => {
    if (!cookingMode) return undefined;

    let wakeLock = null;
    let cancelled = false;

    const requestWakeLock = async () => {
      try {
        if ("wakeLock" in navigator) {
          wakeLock = await navigator.wakeLock.request("screen");
          if (cancelled) await wakeLock.release();
        }
      } catch (error) {
        console.info(
          "Screen Wake Lock is unavailable:",
          error?.message || error
        );
      }
    };

    requestWakeLock();

    return () => {
      cancelled = true;
      if (wakeLock) wakeLock.release().catch(() => {});
    };
  }, [cookingMode]);

  // Stop any timer sound and release the audio resource when leaving the recipe.
  useEffect(() => {
    return () => {
      if (timerAudioContext.current) {
        timerAudioContext.current.close().catch(() => {});
        timerAudioContext.current = null;
      }
    };
  }, []);

  return (
    <section className="kitchen-recipe-preview">
      <button
        className="kitchen-back-button"
        type="button"
        onClick={closeRecipe}
      >
        ← Back to meals
      </button>

      {(meal.display_image_url || meal.image_url) && (
  <img
    className="kitchen-recipe-image"
    src={meal.display_image_url || meal.image_url}
    alt={meal.name}
  />
)}

      <header className={`kitchen-recipe-heading ${cookingMode ? "cooking-mode" : ""}`}>
        <div>
          <div className="kitchen-eyebrow">FAMILY RECIPE</div>
          <h2>{meal.name}</h2>

          <div className="kitchen-meal-card-meta">
            {meal.meal_types?.map((type) => (
              <span key={type}>{type}</span>
            ))}
            {meal.food_categories?.map((category) => (
              <span key={category}>{category}</span>
            ))}
            {!meal.food_categories?.length && meal.category && (
              <span>{meal.category}</span>
            )}
            {meal.theme && <span>{meal.theme}</span>}
          </div>
        </div>
      </header>

      {meal.notes && (
        <div className="kitchen-recipe-notes">{meal.notes}</div>
      )}

      <div className="kitchen-recipe-details">
        {meal.prep_time_minutes != null && (
          <div>
            <span>PREP TIME</span>
            <strong>{meal.prep_time_minutes} min</strong>
          </div>
        )}

        {meal.cook_time_minutes != null && (
          <div>
            <span>COOK TIME</span>
            <strong>{meal.cook_time_minutes} min</strong>
          </div>
        )}

        {meal.servings != null && (
          <div>
            <span>SERVINGS</span>
            <strong>{meal.servings}</strong>
          </div>
        )}
      </div>

      {meal.source_url && (
        <p className="kitchen-recipe-source">
          <a href={meal.source_url} target="_blank" rel="noreferrer">
            View original recipe source
          </a>
        </p>
      )}

      <section
        id="kitchen-recipe-ingredients"
        className="kitchen-recipe-section"
      >
        <h3>Ingredients</h3>

        <div className="kitchen-recipe-ingredient-columns">
          <div>
            <h4>Shopping List</h4>
            {renderIngredients(shoppingIngredients)}
          </div>

          <div>
            <h4>Already in Pantry</h4>
            {renderIngredients(pantryIngredients)}
          </div>
        </div>
      </section>

      {cookingMode && (
        <div
          className={`kitchen-cook-timer ${timerFinished ? "is-finished" : ""}`}
          role="region"
          aria-label="Cooking timer"
        >
          <div className="kitchen-cook-timer-display">
            <span>Cooking Timer</span>
            <strong>{formatTimerTime(timerRemainingSeconds)}</strong>
            {timerFinished && <small>Time's up! Press Reset to silence.</small>}
          </div>

          <div className="kitchen-cook-timer-settings">
            <label>
              Minutes
              <select
                value={timerMinutes}
                disabled={timerRunning || timerFinished}
                onChange={(event) =>
                  updateTimerDuration(event.target.value, timerSeconds)
                }
              >
                {Array.from({ length: 1000 }, (_, minute) => (
                  <option key={minute} value={String(minute)}>
                    {String(minute).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </label>

            <span className="kitchen-cook-timer-separator">:</span>

            <label>
              Seconds
              <select
                value={timerSeconds}
                disabled={timerRunning || timerFinished}
                onChange={(event) =>
                  updateTimerDuration(timerMinutes, event.target.value)
                }
              >
                {Array.from({ length: 60 }, (_, second) => (
                  <option key={second} value={String(second)}>
                    {String(second).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="kitchen-cook-timer-controls">
            <button
              type="button"
              className="kitchen-primary-button"
              disabled={timerFinished}
              onClick={timerRunning ? pauseTimer : startOrResumeTimer}
            >
              {timerRunning ? "Pause" : "Start"}
            </button>

            <button
              type="button"
              className="kitchen-secondary-button"
              onClick={resetTimer}
            >
              Reset
            </button>
          </div>
        </div>
      )}

      <section className="kitchen-recipe-section kitchen-recipe-instructions">
        <div className="kitchen-recipe-section-heading">
          <h3>Cooking Instructions</h3>
          <button
            type="button"
            className="kitchen-primary-button"
            disabled={!instructions.length}
            onClick={() => {
              if (cookingMode) stopTimerForExit();
              setCookingMode((value) => !value);
              setCookingStep(0);
            }}
          >
            {cookingMode ? "Exit Cooking Mode" : "Start Cooking Mode"}
          </button>
        </div>

        {!instructions.length ? (
          <p className="kitchen-muted">
            No cooking instructions have been added yet.
          </p>
        ) : cookingMode ? (
          <div className="kitchen-cooking-step-card">
            <div className="kitchen-cooking-progress">
              <span>
                Step {cookingStep + 1} of {instructions.length}
              </span>
              <div>
                <span
                  style={{
                    width: `${((cookingStep + 1) / instructions.length) * 100}%`,
                  }}
                />
              </div>
            </div>

            <p className="kitchen-cooking-step-text">
              {instructions[cookingStep]}
            </p>

            <div className="kitchen-cooking-step-actions">
              <button
                type="button"
                className="kitchen-secondary-button"
                onClick={() =>
                  document
                    .getElementById("kitchen-recipe-ingredients")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                View Ingredients
              </button>

              <button
                type="button"
                className="kitchen-secondary-button"
                disabled={cookingStep === 0}
                onClick={() =>
                  setCookingStep((value) => Math.max(0, value - 1))
                }
              >
                Previous
              </button>

              {cookingStep < instructions.length - 1 ? (
                <button
                  type="button"
                  className="kitchen-primary-button"
                  onClick={() =>
                    setCookingStep((value) =>
                      Math.min(instructions.length - 1, value + 1)
                    )
                  }
                >
                  Next
                </button>
              ) : (
                <button
                  type="button"
                  className="kitchen-primary-button"
                  onClick={() => {
                    stopTimerForExit();
                    setCookingMode(false);
                    setCookingStep(0);
                  }}
                >
                  Finish
                </button>
              )}
            </div>
          </div>
        ) : (
          <ol className="kitchen-instructions-list">
            {instructions.map((step, index) => (
              <li key={`${index}-${step}`}>{step}</li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}
