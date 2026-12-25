
import { useEffect, useState } from "react";
import { supabase } from "../../../services/supabase/client";
import {
  saveHouseholdMeal,
  uploadMealImage,
  deleteHouseholdMeal,
} from "../../../services/kitchen/kitchenService";
import { DEFAULT_AISLES } from "../kitchenOptions";

const DEFAULT_UNITS = [
  "each", "g", "kg", "ml", "L", "tsp", "tbsp",
  "cup", "cups", "oz", "lb", "package", "can",
  "bottle", "bunch", "clove", "head", "slice",
  "stick", "sprig", "stalk", "pinch", "dash",
  "jar", "bag", "box", "packet", "Other",
];

const DEFAULT_CATEGORIES = [
  "Chicken",
  "Beef",
  "Pork",
  "Fish",
  "Vegetarian",
  "Other",
];

function getMealDraftKey(householdId, mealId) {
  return `family-kitchen-meal-draft-${householdId || "default"}-${mealId || "new"}`;
}

function readMealDraft(key) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : null;
  } catch (draftError) {
    console.warn("Could not restore the meal editor draft:", draftError);
    return null;
  }
}

function emptyIngredient() {
  return {
    id: "",
    name: "",
    quantity: "",
    unit: "",
    aisle: "Other",
    ingredient_type: "shopping",
  };
}

function parseImportedIngredient(rawValue) {
  const raw = String(rawValue || "").trim();

  if (!raw) {
    return emptyIngredient();
  }

  const quantityPattern =
    String.raw`(?:\d+\s+\d+\/\d+|\d+\s*[¼½¾⅓⅔⅛⅜⅝⅞]|\d+\/\d+|\d+(?:\.\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])`;

  const match = raw.match(
    new RegExp(
      "^(" +
        quantityPattern +
        "(?:\\s*(?:-|–|to)\\s*" +
        quantityPattern +
        ")?)\\s*(.*)$",
      "i"
    )
  );

  if (!match) {
    return {
      ...emptyIngredient(),
      name: raw,
    };
  }

  const quantity = match[1].trim();
  let remainder = match[2].trim();
  let unit = "";

  const unitAliases = [
    [/^(?:teaspoons?|tsp\.?)\s*/i, "tsp"],
    [/^(?:tablespoons?|tbsp\.?)\s*/i, "tbsp"],
    [/^(?:cups?)\s*/i, "cup"],
    [/^(?:pounds?|lbs?)\s*/i, "lb"],
    [/^(?:ounces?|oz\.?)\s*/i, "oz"],
    [/^(?:grams?|g)\s*/i, "g"],
    [/^(?:kilograms?|kgs?)\s*/i, "kg"],
    [/^(?:milliliters?|millilitres?|ml)\s*/i, "ml"],
    [/^(?:liters?|litres?|l)\s*/i, "L"],
    [/^(?:packages?|pkgs?)\s*/i, "package"],
    [/^(?:cans?)\s*/i, "can"],
    [/^(?:bottles?)\s*/i, "bottle"],
    [/^(?:bunches?|bunch)\s*/i, "bunch"],
    [/^(?:cloves?)\s*/i, "clove"],
    [/^(?:heads?)\s*/i, "head"],
    [/^(?:slices?)\s*/i, "slice"],
    [/^(?:sticks?)\s*/i, "stick"],
    [/^(?:sprigs?)\s*/i, "sprig"],
    [/^(?:stalks?|stalk)\s*/i, "stalk"],
    [/^(?:pinches?)\s*/i, "pinch"],
    [/^(?:dashes?)\s*/i, "dash"],
    [/^(?:jars?)\s*/i, "jar"],
    [/^(?:bags?)\s*/i, "bag"],
    [/^(?:boxes?)\s*/i, "box"],
    [/^(?:packets?|sachets?)\s*/i, "packet"],
  ];

  for (const [pattern, normalized] of unitAliases) {
    const unitMatch = remainder.match(pattern);

    if (unitMatch) {
      unit = normalized;
      remainder = remainder.slice(unitMatch[0].length).trim();
      break;
    }
  }

  return {
    ...emptyIngredient(),
    quantity,
    unit,
    name: remainder || raw,
  };
}

export default function KitchenMealEditor({
  householdId,
  meal,
  foodCategories = DEFAULT_CATEGORIES,
  measurementUnits = DEFAULT_UNITS,
  themes = [],
  onCancel,
  onSaved,
  onDeleted,
}) {
  const isEditing = Boolean(meal?.id);
  const draftKey = getMealDraftKey(householdId, meal?.id);
  const [initialDraft] = useState(() => readMealDraft(draftKey));

  const [name, setName] = useState(
    () => initialDraft?.name ?? meal?.name ?? ""
  );

  const [mealTypes, setMealTypes] = useState(
    () => initialDraft?.mealTypes ?? meal?.meal_types ?? []
  );

  const [selectedCategories, setSelectedCategories] = useState(() =>
    initialDraft?.selectedCategories ??
    (meal?.food_categories?.length
      ? meal.food_categories
      : meal?.category
        ? [meal.category]
        : [])
  );

  const [customCategory, setCustomCategory] = useState(
    () => initialDraft?.customCategory ?? ""
  );

  const [theme, setTheme] = useState(
    () => initialDraft?.theme ?? meal?.theme ?? ""
  );

  const [isCustomTheme, setIsCustomTheme] = useState(
    () => initialDraft?.isCustomTheme ?? false
  );

  const availableThemes = [
    ...new Set([...themes, meal?.theme, theme]),
  ]
    .map((item) => item?.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  const [notes, setNotes] = useState(
    () => initialDraft?.notes ?? meal?.notes ?? ""
  );

  const [prepTime, setPrepTime] = useState(
    () => initialDraft?.prepTime ?? meal?.prep_time_minutes ?? ""
  );

  const [cookTime, setCookTime] = useState(
    () => initialDraft?.cookTime ?? meal?.cook_time_minutes ?? ""
  );

  const [servings, setServings] = useState(
    () => initialDraft?.servings ?? meal?.servings ?? ""
  );

  const [instructions, setInstructions] = useState(() =>
    initialDraft?.instructions ??
    (Array.isArray(meal?.instructions)
      ? meal.instructions.join("\n")
      : meal?.instructions || "")
  );

  const [ingredients, setIngredients] = useState(() =>
    initialDraft?.ingredients ??
    (meal?.meal_ingredients?.length
      ? meal.meal_ingredients.map((item) => ({
          id: item.id || "",
          name: item.name || "",
          quantity: item.quantity || "",
          unit: item.unit || "",
          aisle: item.aisle || "Other",
          ingredient_type: item.ingredient_type || "shopping",
        }))
      : [emptyIngredient()])
  );

  const [imageUrl, setImageUrl] = useState(
    () => initialDraft?.imageUrl ?? (meal?.image_storage_path ? "" : meal?.image_url || "")
  );

  const [imageStoragePath, setImageStoragePath] = useState(
    () => initialDraft?.imageStoragePath ?? meal?.image_storage_path ?? ""
  );

  const [originalImageStoragePath] = useState(
    () => initialDraft?.originalImageStoragePath ?? meal?.image_storage_path ?? ""
  );

  const [imageFile, setImageFile] = useState(null);

  const [imageFileNeedsReselection, setImageFileNeedsReselection] = useState(
    () => Boolean(initialDraft?.imageFileNeedsReselection)
  );

  const [imagePreview, setImagePreview] = useState(
    () => initialDraft?.imagePreview ??
      meal?.display_image_url ??
      meal?.image_url ??
      ""
  );

  const [removeImage, setRemoveImage] = useState(
    () => initialDraft?.removeImage ?? false
  );

  const [recipeImportUrl, setRecipeImportUrl] = useState(
    () => initialDraft?.recipeImportUrl ?? ""
  );

  const [sourceUrl, setSourceUrl] = useState(
    () => initialDraft?.sourceUrl ?? meal?.source_url ?? ""
  );

  const [recipeImportMessage, setRecipeImportMessage] = useState(
    () => initialDraft?.recipeImportMessage ?? ""
  );

  const [recipeImporting, setRecipeImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  // Automatically save the editable form as a local draft.
  // Temporary state and File objects are deliberately excluded.
  useEffect(() => {
    const draft = {
      name,
      mealTypes,
      selectedCategories,
      customCategory,
      theme,
      isCustomTheme,
      notes,
      prepTime,
      cookTime,
      servings,
      instructions,
      ingredients,
      imageUrl,
      imageStoragePath,
      originalImageStoragePath,
      imagePreview: imagePreview?.startsWith("blob:") ? "" : imagePreview,
      imageFileNeedsReselection:
        Boolean(imageFile) || imageFileNeedsReselection,
      removeImage,
      recipeImportUrl,
      sourceUrl,
      recipeImportMessage,
    };

    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch (draftError) {
      console.warn("Could not save the meal editor draft:", draftError);
    }
  }, [
    draftKey,
    name,
    mealTypes,
    selectedCategories,
    customCategory,
    theme,
    isCustomTheme,
    notes,
    prepTime,
    cookTime,
    servings,
    instructions,
    ingredients,
    imageUrl,
    imageStoragePath,
    originalImageStoragePath,
    imagePreview,
    imageFile,
    imageFileNeedsReselection,
    removeImage,
    recipeImportUrl,
    sourceUrl,
    recipeImportMessage,
  ]);

  function clearMealDraft() {
    try {
      localStorage.removeItem(draftKey);
    } catch (draftError) {
      console.warn("Could not clear the meal editor draft:", draftError);
    }
  }

  function handleCancel() {
    clearMealDraft();
    onCancel?.();
  }

  function updateIngredient(index, field, value) {
    setIngredients((current) =>
      current.map((ingredient, itemIndex) =>
        itemIndex === index
          ? { ...ingredient, [field]: value }
          : ingredient
      )
    );
  }

  function addIngredient() {
    setIngredients((current) => [
      ...current,
      emptyIngredient(),
    ]);
  }

  function removeIngredient(index) {
    setIngredients((current) =>
      current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  function toggleMealType(type) {
    setMealTypes((current) =>
      current.includes(type)
        ? current.filter((item) => item !== type)
        : [...current, type]
    );
  }

  function toggleCategory(category) {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category]
    );
  }

  async function addCustomCategory() {
    const categoryName = customCategory.trim();

    if (!categoryName) return;

    const existingCategory = foodCategories.find(
      (category) =>
        category.toLowerCase() === categoryName.toLowerCase()
    );

    if (existingCategory) {
      setSelectedCategories((current) =>
        current.includes(existingCategory)
          ? current
          : [...current, existingCategory]
      );

      setCustomCategory("");
      return;
    }

    const { error: insertError } = await supabase
      .from("household_food_categories")
      .insert({
        household_id: householdId,
        name: categoryName,
      });

    if (insertError) {
      if (insertError.code === "23505") {
        setError("That category already exists.");
      } else {
        setError(
          insertError.message || "Could not save custom category."
        );
      }

      return;
    }

    setSelectedCategories((current) => [
      ...current,
      categoryName,
    ]);

    setCustomCategory("");
    setError("");
  }

  async function saveCustomMeasurementUnits() {
    const knownUnits = new Set(
      [...DEFAULT_UNITS, ...measurementUnits].map((unit) =>
        unit.trim().toLowerCase().replace(/\s+/g, " ")
      )
    );

    const customUnits = [
      ...new Set(
        ingredients
          .map((item) => String(item.unit || "").trim())
          .filter(
            (unit) =>
              unit &&
              !knownUnits.has(
                unit.toLowerCase().replace(/\s+/g, " ")
              )
          )
      ),
    ];

    for (const unit of customUnits) {
      const { error: unitError } = await supabase
        .from("household_measurement_units")
        .insert({
          household_id: householdId,
          name: unit,
          normalized_name: unit.toLowerCase().replace(/\s+/g, " "),
        });

      if (unitError && unitError.code !== "23505") {
        throw unitError;
      }
    }
  }

  function handleImageUrlChange(value) {
    setImageUrl(value);
    setImageStoragePath("");
    setRemoveImage(false);
    setImageFile(null);
    setImageFileNeedsReselection(false);
    setImagePreview(value.trim());
  }

  function handleImageFileChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Images must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setError("");
    setImageFile(file);
    setImageFileNeedsReselection(false);
    setImageUrl("");
    setImageStoragePath("");
    setRemoveImage(false);
    setImagePreview(URL.createObjectURL(file));
  }

  function clearImage() {
    setImageFile(null);
    setImageFileNeedsReselection(false);
    setImageUrl("");
    setImageStoragePath("");
    setImagePreview("");
    setRemoveImage(true);
  }

  async function importRecipeFromUrl() {
    const url = recipeImportUrl.trim();

    if (!/^https:\/\/\S+$/i.test(url)) {
      setRecipeImportMessage(
        "Please enter a complete HTTPS recipe URL."
      );
      return;
    }

    try {
      const parsedUrl = new URL(url);

      if (parsedUrl.username || parsedUrl.password) {
        setRecipeImportMessage(
          "Please use a recipe URL without login credentials."
        );
        return;
      }
    } catch {
      setRecipeImportMessage("Please enter a valid recipe URL.");
      return;
    }

    if (
      isEditing &&
      !window.confirm(
        "Importing will replace the unsaved fields in this editor. Your saved meal will not change until you review and press Save Meal. Continue?"
      )
    ) {
      return;
    }

    setRecipeImporting(true);
    setRecipeImportMessage("");
    setError("");

    try {
      const { data, error: invokeError } =
        await supabase.functions.invoke("import-recipe", {
          body: { url, householdId },
        });

      if (invokeError) throw invokeError;

      if (!data || !data.name) {
        throw new Error(
          data?.error || "No recipe data was found on that page."
        );
      }

      setName(data.name || "");
      setPrepTime(data.prepTimeMinutes ?? "");
      setCookTime(data.cookTimeMinutes ?? "");
      setServings(data.servings ?? "");

      setInstructions(
        Array.isArray(data.instructions)
          ? data.instructions.join("\n")
          : ""
      );

      const importedImage =
        typeof data.imageUrl === "string" &&
        /^https:\/\//i.test(data.imageUrl)
          ? data.imageUrl
          : "";

      setImageUrl(importedImage);
      setImageFile(null);
      setImageFileNeedsReselection(false);
      setImageStoragePath("");
      setImagePreview(importedImage);
      setRemoveImage(false);

      setRecipeImportUrl(url);
      setSourceUrl(url);

      setIngredients(
        (Array.isArray(data.ingredients) ? data.ingredients : []).map(
          (raw) => ({
            ...parseImportedIngredient(raw),
            ingredient_type: "shopping",
          })
        )
      );

      setRecipeImportMessage(
        "Recipe details imported. Review and edit everything below, then choose Save Meal. Nothing has been saved yet."
      );
    } catch (importError) {
      setRecipeImportMessage(
        `Could not import this recipe: ${
          importError.message || "Unknown error"
        }`
      );
    } finally {
      setRecipeImporting(false);
    }
  }

  async function removeUploadedImage(path) {
    if (!path) return;

    const { error: removeError } = await supabase.storage
      .from("meal-images")
      .remove([path]);

    if (removeError) {
      console.error("Could not remove uploaded meal image:", removeError);
    }
  }

  async function cleanupNewMeal(createdMealId, uploadedPath) {
    if (!createdMealId) return;

    // Remove the new upload first. The meal is new, so its previous
    // image is not one that needs to be preserved.
    if (uploadedPath) {
      await removeUploadedImage(uploadedPath);
    }

    try {
      await deleteHouseholdMeal(householdId, createdMealId);
    } catch (cleanupError) {
      console.error(
        "Could not remove the newly created meal after a failed save:",
        cleanupError
      );
    }
  }

  async function cleanupExistingMealImage(mealId, uploadedPath) {
    if (!mealId || !uploadedPath) return;

    try {
      // The meal row may already have been updated even if saving its
      // ingredients subsequently failed. Only remove the upload if
      // the database does not reference it.
      const { data: currentMeal, error: lookupError } = await supabase
        .from("meals")
        .select("image_storage_path")
        .eq("id", mealId)
        .eq("household_id", householdId)
        .maybeSingle();

      if (lookupError) {
        console.warn(
          "Could not check whether the uploaded image was saved. Keeping it to avoid breaking the meal image.",
          lookupError
        );
        return;
      }

      if (currentMeal?.image_storage_path !== uploadedPath) {
        await removeUploadedImage(uploadedPath);
      }
    } catch (cleanupError) {
      console.warn(
        "Could not safely check the uploaded image. Keeping it for now.",
        cleanupError
      );
    }
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!name.trim()) {
      setError("Please enter a meal name.");
      return;
    }

    if (!householdId) {
      setError("A household ID is required.");
      return;
    }

    setSaving(true);
    setError("");

    let uploadedImagePath = "";
    let newlyCreatedMealId = null;

    try {
      await saveCustomMeasurementUnits();

      const mealData = {
        id: meal?.id || null,
        name,
        meal_types: mealTypes,
        food_categories: selectedCategories,
        theme,
        notes,
        prep_time_minutes: prepTime,
        cook_time_minutes: cookTime,
        servings,
        instructions,
        image_url: imageUrl,
        image_storage_path: imageStoragePath,
        original_image_storage_path: originalImageStoragePath,
        source_url: sourceUrl.trim(),
      };

      let savedMeal;

      if (!meal?.id && imageFile) {
        // Create the meal first so the upload can use its meal ID.
        // If anything later fails, we can clean up this new meal.
        savedMeal = await saveHouseholdMeal({
          householdId,
          meal: mealData,
          ingredients: [],
        });

        newlyCreatedMealId = savedMeal.id;

        uploadedImagePath = await uploadMealImage(
          imageFile,
          householdId,
          savedMeal.id
        );

        mealData.id = savedMeal.id;
        mealData.image_storage_path = uploadedImagePath;
        mealData.original_image_storage_path = "";
      } else if (meal?.id && imageFile) {
        uploadedImagePath = await uploadMealImage(
          imageFile,
          householdId,
          meal.id
        );

        mealData.image_storage_path = uploadedImagePath;
      }

      if (removeImage) {
        mealData.image_url = "";
        mealData.image_storage_path = "";
      }

      savedMeal = await saveHouseholdMeal({
        householdId,
        meal: mealData,
        ingredients,
      });

      // The new meal and its ingredients have now been saved.
      // It is no longer eligible for failure cleanup.
      newlyCreatedMealId = null;

      clearMealDraft();
      await onSaved?.(savedMeal);
    } catch (saveError) {
      console.error("Could not save meal:", saveError);

      if (newlyCreatedMealId) {
        await cleanupNewMeal(
          newlyCreatedMealId,
          uploadedImagePath
        );
      } else if (uploadedImagePath && meal?.id) {
        // For an existing meal, do not blindly remove the new image:
        // the meal row may already reference it if a later operation
        // failed. Check the database before cleaning it up.
        await cleanupExistingMealImage(
          meal.id,
          uploadedImagePath
        );
      }

      setError(
        saveError.message || "Something went wrong while saving."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!meal?.id) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${meal.name}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setDeleting(true);
    setError("");

    try {
      await deleteHouseholdMeal(householdId, meal.id);
      clearMealDraft();
      await onDeleted?.();
    } catch (deleteError) {
      console.error("Could not delete meal:", deleteError);
      setError(
        deleteError.message || "Could not delete this meal."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="kitchen-editor">
      <div className="kitchen-editor-header">
        <div>
          <div className="kitchen-eyebrow">FAMILY KITCHEN</div>
          <h2>{isEditing ? "Edit Meal" : "Add a New Meal"}</h2>
          <p>
            Save a family favourite or import a recipe to get started.
          </p>
        </div>

        <div className="kitchen-editor-header-actions">
          <button
            type="button"
            className="kitchen-secondary-button"
            onClick={handleCancel}
            disabled={saving || deleting}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="kitchen-meal-editor-form"
            className="kitchen-primary-button"
            disabled={saving || deleting}
          >
            {saving
              ? "Saving..."
              : isEditing
                ? "Save Changes"
                : "Save Meal"}
          </button>
        </div>
      </div>

      <form id="kitchen-meal-editor-form" onSubmit={handleSave}>
        {error && (
          <div className="kitchen-editor-error" role="alert">
            {error}
          </div>
        )}

        <div className="kitchen-editor-section">
          <h3>Meal Details</h3>

          <label className="kitchen-editor-field">
            <span>Meal Name *</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Homemade Chicken Pot Pie"
              required
            />
          </label>

          <div className="kitchen-editor-field">
            <span>Meal Types</span>
            <p className="kitchen-editor-help">
              Choose when this meal is suitable to serve.
            </p>

            <div className="kitchen-editor-checks">
              {["Breakfast", "Lunch", "Dinner"].map((type) => (
                <label
                  key={type}
                  className={`kitchen-editor-choice ${
                    mealTypes.includes(type) ? "is-selected" : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={mealTypes.includes(type)}
                    onChange={() => toggleMealType(type)}
                  />
                  {type}
                </label>
              ))}
            </div>
          </div>

          <div className="kitchen-editor-field">
            <span>Food Categories</span>
            <p className="kitchen-editor-help">
              Choose one or more categories. These are separate from
              meal types and themes.
            </p>

            <div className="kitchen-editor-checks">
              {[...new Set([...foodCategories, ...DEFAULT_CATEGORIES])]
                .sort((a, b) => a.localeCompare(b))
                .map((category) => (
                  <label
                    key={category}
                    className={`kitchen-editor-choice ${
                      selectedCategories.includes(category) ? "is-selected" : ""
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(category)}
                      onChange={() => toggleCategory(category)}
                    />
                    {category}
                  </label>
                ))}
            </div>

            <div className="kitchen-editor-inline-add">
              <input
                type="text"
                value={customCategory}
                onChange={(event) =>
                  setCustomCategory(event.target.value)
                }
                placeholder="Add a custom category"
              />

              <button
                type="button"
                className="kitchen-secondary-button"
                onClick={addCustomCategory}
              >
                Add
              </button>
            </div>
          </div>

          <div className="kitchen-editor-field">
            <span>Theme</span>

            <select
              value={isCustomTheme ? "__custom__" : theme}
              onChange={(event) => {
                if (event.target.value === "__custom__") {
                  setIsCustomTheme(true);
                  setTheme("");
                } else {
                  setIsCustomTheme(false);
                  setTheme(event.target.value);
                }
              }}
            >
              <option value="">No theme</option>

              {availableThemes.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}

              <option value="__custom__">+ Add a custom theme</option>
            </select>

            {isCustomTheme && (
              <input
                type="text"
                value={theme}
                onChange={(event) => setTheme(event.target.value)}
                placeholder="Enter a new theme"
                autoFocus
              />
            )}
          </div>

          <label className="kitchen-editor-field">
            <span>Notes</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder="Any helpful notes about this meal..."
            />
          </label>
        </div>

        <div className="kitchen-editor-section kitchen-editor-import">
          <h3>Import a Recipe</h3>
          <p className="kitchen-editor-help">
            Paste a recipe webpage URL. We'll import the available
            details so you can review and edit them before saving.
          </p>

          <div className="kitchen-editor-inline-add">
            <input
              type="url"
              value={recipeImportUrl}
              onChange={(event) =>
                setRecipeImportUrl(event.target.value)
              }
              placeholder="https://example.com/recipe"
            />

            <button
              type="button"
              className="kitchen-primary-button"
              onClick={importRecipeFromUrl}
              disabled={recipeImporting}
            >
              {recipeImporting ? "Importing..." : "Import Recipe"}
            </button>
          </div>

          {recipeImportMessage && (
            <p className="kitchen-editor-import-message" role="status">
              {recipeImportMessage}
            </p>
          )}
        </div>

        <div className="kitchen-editor-section">
          <h3>Recipe Information</h3>

          <div className="kitchen-editor-three-columns">
            <label className="kitchen-editor-field">
              <span>Prep Time (minutes)</span>
              <input
                type="number"
                min="0"
                value={prepTime}
                onChange={(event) =>
                  setPrepTime(event.target.value)
                }
              />
            </label>

            <label className="kitchen-editor-field">
              <span>Cook Time (minutes)</span>
              <input
                type="number"
                min="0"
                value={cookTime}
                onChange={(event) =>
                  setCookTime(event.target.value)
                }
              />
            </label>

            <label className="kitchen-editor-field">
              <span>Servings</span>
              <input
                type="number"
                min="1"
                value={servings}
                onChange={(event) =>
                  setServings(event.target.value)
                }
              />
            </label>
          </div>

          <label className="kitchen-editor-field">
            <span>Source URL</span>
            <input
              type="url"
              value={sourceUrl}
              onChange={(event) =>
                setSourceUrl(event.target.value)
              }
              placeholder="https://example.com/original-recipe"
            />
          </label>

          <label className="kitchen-editor-field">
            <span>Cooking Instructions</span>
            <p className="kitchen-editor-help">
              Enter one instruction per line.
            </p>
            <textarea
              value={instructions}
              onChange={(event) =>
                setInstructions(event.target.value)
              }
              rows={8}
              placeholder={"1. Prepare the ingredients...\n2. Cook until..."}
            />
          </label>
        </div>

        <div className="kitchen-editor-section">
          <h3>Meal Image</h3>

          {imagePreview && (
            <div className="kitchen-editor-image-preview">
              <img src={imagePreview} alt="Meal preview" />
            </div>
          )}

          <label className="kitchen-editor-field">
            <span>Image URL</span>
            <input
              type="url"
              value={imageUrl}
              onChange={(event) =>
                handleImageUrlChange(event.target.value)
              }
              placeholder="https://example.com/meal-image.jpg"
            />
          </label>

          <label className="kitchen-editor-field">
            <span>Or Upload an Image</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleImageFileChange}
            />
            <small>JPG, PNG or WebP. Maximum 5 MB.</small>
          </label>

          {imageFileNeedsReselection && (
            <p className="kitchen-editor-help" role="status">
              A new image file was selected before this draft was interrupted.
              Please select that image again before saving if you still want to use it.
            </p>
          )}

          {(imagePreview || imageStoragePath) && (
            <button
              type="button"
              className="kitchen-secondary-button"
              onClick={clearImage}
            >
              Remove Image
            </button>
          )}
        </div>

        <div className="kitchen-editor-section">
          <div className="kitchen-editor-section-heading">
            <div>
              <h3>Ingredients</h3>
              <p className="kitchen-editor-help">
                Keep pantry ingredients separate from items to buy.
              </p>
            </div>

            <button
              type="button"
              className="kitchen-secondary-button"
              onClick={addIngredient}
            >
              + Add Ingredient
            </button>
          </div>

          <div className="kitchen-editor-ingredients">
            {ingredients.map((ingredient, index) => (
              <div
                className="kitchen-editor-ingredient"
                key={ingredient.id || `new-${index}`}
              >
                <div className="kitchen-editor-ingredient-heading">
                  <button
                    type="button"
                    className="kitchen-editor-remove"
                    onClick={() => removeIngredient(index)}
                    aria-label={`Remove ingredient ${index + 1}`}
                  >
                    Remove
                  </button>
                </div>

                <div className="kitchen-editor-ingredient-grid">
                  <label className="kitchen-editor-field">
                    <span>Ingredient Name</span>
                    <input
                      type="text"
                      value={ingredient.name}
                      onChange={(event) =>
                        updateIngredient(
                          index,
                          "name",
                          event.target.value
                        )
                      }
                      placeholder="e.g. Chicken breast"
                    />
                  </label>

                  <label className="kitchen-editor-field">
                    <span>Quantity</span>
                    <input
                      type="text"
                      value={ingredient.quantity}
                      onChange={(event) =>
                        updateIngredient(
                          index,
                          "quantity",
                          event.target.value
                        )
                      }
                      placeholder="e.g. 2"
                    />
                  </label>

                  <label className="kitchen-editor-field">
                    <span>Measurement</span>
                    <input
                      type="text"
                      list="kitchen-measurement-options"
                      value={ingredient.unit}
                      onChange={(event) =>
                        updateIngredient(
                          index,
                          "unit",
                          event.target.value
                        )
                      }
                      placeholder="Type or choose a unit"
                    />
                  </label>

                  <label className="kitchen-editor-field">
                    <span>Aisle</span>
                    <select
                      value={ingredient.aisle}
                      onChange={(event) =>
                        updateIngredient(
                          index,
                          "aisle",
                          event.target.value
                        )
                      }
                    >
                      {DEFAULT_AISLES.map((aisle) => (
                        <option key={aisle} value={aisle}>
                          {aisle}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="kitchen-editor-field">
                  <span>Ingredient Type</span>

                  <div className="kitchen-editor-checks">
                    <label>
                      <input
                        type="radio"
                        name={`ingredient-type-${index}`}
                        checked={
                          ingredient.ingredient_type === "shopping"
                        }
                        onChange={() =>
                          updateIngredient(
                            index,
                            "ingredient_type",
                            "shopping"
                          )
                        }
                      />
                      Shopping List
                    </label>

                    <label>
                      <input
                        type="radio"
                        name={`ingredient-type-${index}`}
                        checked={
                          ingredient.ingredient_type === "pantry"
                        }
                        onChange={() =>
                          updateIngredient(
                            index,
                            "ingredient_type",
                            "pantry"
                          )
                        }
                      />
                      Already in Pantry
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <datalist id="kitchen-measurement-options">
            {[...new Set([...measurementUnits, ...DEFAULT_UNITS])]
              .sort((a, b) => a.localeCompare(b))
              .map((unit) => (
                <option key={unit} value={unit} />
              ))}
          </datalist>
        </div>

        <div className="kitchen-editor-footer">
          {isEditing && (
            <button
              type="button"
              className="kitchen-editor-delete-button"
              onClick={handleDelete}
              disabled={saving || deleting}
            >
              {deleting ? "Deleting..." : "Delete Meal"}
            </button>
          )}

          <div className="kitchen-editor-footer-actions">
            <button
              type="button"
              className="kitchen-secondary-button"
              onClick={handleCancel}
              disabled={saving || deleting}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="kitchen-primary-button"
              disabled={saving || deleting}
            >
              {saving
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Save Meal"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
