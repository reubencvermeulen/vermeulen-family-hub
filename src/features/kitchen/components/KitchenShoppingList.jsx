import { useEffect, useMemo, useState } from "react";
import { DEFAULT_AISLES, DEFAULT_MEASUREMENT_UNITS } from "../kitchenOptions";

function addDays(dateKey, days) {
  if (!dateKey) return "";

  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);

  const nextYear = date.getFullYear();
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getDate()).padStart(2, "0");

  return `${nextYear}-${nextMonth}-${nextDay}`;
}

function formatDate(dateKey) {
  if (!dateKey) return "";

  const [year, month, day] = dateKey.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function getItemAmount(item) {
  return item.amountText ||
    [item.quantity, item.unit].filter(Boolean).join(" ");
}

function buildShoppingText(items, startDate, endDate) {
  const lines = [
    "Family Shopping List",
    `${formatDate(startDate)} – ${formatDate(endDate)}`,
    "",
  ];

  const groups = new Map();

  items.forEach((item) => {
    const aisle = item.aisle || "Other";

    if (!groups.has(aisle)) groups.set(aisle, []);
    groups.get(aisle).push(item);
  });

  [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([aisle, aisleItems]) => {
      lines.push(aisle);

      aisleItems.forEach((item) => {
        const amount = getItemAmount(item);
        const check = item.isChecked ? "[x]" : "[ ]";

        lines.push(
          `${check} ${item.name}${amount ? ` – ${amount}` : ""}`
        );
      });

      lines.push("");
    });

  return lines.join("\n").trim();
}

export default function KitchenShoppingList({ shopping, measurementUnits = DEFAULT_MEASUREMENT_UNITS }) {
  const {
    cycle,
    groupedItems,
    visibleItems,
    history,
    loading,
    error,
    checkedCount,
    totalCount,
    refresh,
    setDateRange,
    addManualItem,
    editManualItem,
    removeManualItem,
    toggleChecked,
    dismissItem,
    finishShopping,
  } = shopping;

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [dateSaving, setDateSaving] = useState(false);

  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [aisle, setAisle] = useState("Other");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [editUnit, setEditUnit] = useState("");
  const [editAisle, setEditAisle] = useState("");

  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!cycle) return;

    setStartDate(cycle.start_date);
    setEndDate(cycle.end_date);
  }, [cycle?.start_date, cycle?.end_date]);

  const suggestions = useMemo(() => {
    const searchTerm = name.trim().toLowerCase();

    if (!searchTerm) return history.slice(0, 8);

    return history
      .filter((item) =>
        item.name?.toLowerCase().includes(searchTerm)
      )
      .slice(0, 8);
  }, [history, name]);

  function selectSuggestion(suggestion) {
    setName(suggestion.name);
    setUnit(suggestion.unit || "");
    setAisle(DEFAULT_AISLES.includes(suggestion.aisle) ? suggestion.aisle : "Other");
    setShowSuggestions(false);
  }

  async function handleAddItem(event) {
    event.preventDefault();

    if (!name.trim()) return;

    setAdding(true);
    setActionError("");
    setMessage("");

    try {
      await addManualItem({
        name,
        quantity,
        unit,
        aisle,
      });

      setName("");
      setQuantity("");
      setUnit("");
      setAisle("Other");
      setShowSuggestions(false);
      setMessage("Item added to your shopping list.");
    } catch (saveError) {
      setActionError(saveError.message || "Unable to add this item.");
    } finally {
      setAdding(false);
    }
  }

  async function handleApplyDates(event) {
    event.preventDefault();

    if (!startDate || !endDate || endDate < startDate) {
      setActionError("Please choose a valid date range.");
      return;
    }

    setDateSaving(true);
    setActionError("");
    setMessage("");

    try {
      await setDateRange(startDate, endDate);
      setMessage("Shopping dates updated.");
    } catch (saveError) {
      setActionError(saveError.message || "Unable to update the dates.");
    } finally {
      setDateSaving(false);
    }
  }

  async function handleQuickRange(days) {
    if (!startDate) return;

    const nextEndDate = addDays(startDate, days);
    setEndDate(nextEndDate);
    setActionError("");
    setMessage("");

    setDateSaving(true);

    try {
      await setDateRange(startDate, nextEndDate);
      setMessage(`Shopping dates set for ${days} days.`);
    } catch (saveError) {
      setActionError(saveError.message || "Unable to update the dates.");
    } finally {
      setDateSaving(false);
    }
  }

  function beginEdit(item) {
    setEditingId(item.id);
    setEditName(item.name);
    setEditQuantity(item.quantity);
    setEditUnit(item.unit);
    setEditAisle(DEFAULT_AISLES.includes(item.aisle) ? item.aisle : "Other");
    setActionError("");
  }

  async function handleSaveEdit(event, itemId) {
    event.preventDefault();

    try {
      await editManualItem(itemId, {
        name: editName,
        quantity: editQuantity,
        unit: editUnit,
        aisle: editAisle,
      });

      setEditingId(null);
      setMessage("Manual item updated.");
      setActionError("");
    } catch (saveError) {
      setActionError(saveError.message || "Unable to update this item.");
    }
  }

  async function handleDelete(itemId) {
    if (!window.confirm("Remove this item from the shopping list?")) {
      return;
    }

    try {
      await removeManualItem(itemId);
      setMessage("Manual item removed.");
      setActionError("");
    } catch (deleteError) {
      setActionError(deleteError.message || "Unable to remove this item.");
    }
  }

  async function handleToggle(item) {
    try {
      await toggleChecked(item);
      setActionError("");
    } catch (saveError) {
      setActionError(saveError.message || "Unable to update this item.");
    }
  }

  async function handleDismiss(item) {
    try {
      await dismissItem(item);
      setMessage(`${item.name} dismissed from this shopping trip.`);
      setActionError("");
    } catch (saveError) {
      setActionError(saveError.message || "Unable to update this item.");
    }
  }

  async function handleCompleteShopping() {
    if (totalCount === 0) {
      setActionError("There are no active items to complete.");
      return;
    }

    const confirmed = window.confirm(
      "Complete this shopping trip?\n\nThis will clear the manual items and checked/dismissed states for this trip. Your saved meal ingredients and reusable manual-item suggestions will remain."
    );

    if (!confirmed) return;

    try {
      await finishShopping();
      setMessage("Shopping trip completed. Your next list is ready.");
      setActionError("");
    } catch (finishError) {
      setActionError(
        finishError.message || "Unable to complete this shopping trip."
      );
    }
  }

  async function handleCopyList() {
    const text = buildShoppingText(
      visibleItems,
      startDate,
      endDate
    );

    try {
      await navigator.clipboard.writeText(text);
      setMessage("Shopping list copied.");
      setActionError("");
    } catch {
      setActionError(
        "Your browser could not copy the list. Try sharing it with WhatsApp or text instead."
      );
    }
  }

  function handleWhatsApp() {
    const text = buildShoppingText(
      visibleItems,
      startDate,
      endDate
    );

    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function handleTextMessage() {
    const text = buildShoppingText(
      visibleItems,
      startDate,
      endDate
    );

    window.location.href = `sms:?body=${encodeURIComponent(text)}`;
  }

  if (loading && !cycle) {
    return (
      <div className="kitchen-shopping-loading">
        <div className="kitchen-spinner" />
        <p>Preparing your shopping list...</p>
      </div>
    );
  }

  if (error && !cycle) {
    return (
      <div className="kitchen-shopping-error">
        <h3>We couldn't load your shopping list</h3>
        <p>{error}</p>
        <button
          type="button"
          className="kitchen-primary-button"
          onClick={refresh}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <section className="kitchen-shopping">
      <section className="kitchen-shopping-dates">
        <div className="kitchen-shopping-quick-ranges">
          <button
            type="button"
            className="kitchen-shopping-range-button"
            onClick={() => handleQuickRange(7)}
            disabled={dateSaving || !startDate}
          >
            1 week
          </button>

          <button
            type="button"
            className="kitchen-shopping-range-button"
            onClick={() => handleQuickRange(14)}
            disabled={dateSaving || !startDate}
          >
            2 weeks
          </button>
        </div>

        <form
          className="kitchen-shopping-date-form"
          onSubmit={handleApplyDates}
        >
          <label>
            <span>Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              required
            />
          </label>

          <label>
            <span>End date</span>
            <input
              type="date"
              min={startDate || undefined}
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              required
            />
          </label>

          <button
            type="submit"
            className="kitchen-primary-button"
            disabled={dateSaving}
          >
            {dateSaving ? "Applying..." : "Apply dates"}
          </button>
        </form>
      </section>

      <section className="kitchen-shopping-add">
        <div className="kitchen-shopping-section-heading">
          <div>
            <h3>Add an item</h3>
            <p>
              Manual items stay on your list when you change the shopping
              dates.
            </p>
          </div>
        </div>

        <form
          className="kitchen-shopping-add-form"
          onSubmit={handleAddItem}
        >
          <div className="kitchen-shopping-name-field">
            <label htmlFor="shopping-item-name">Item</label>
            <input
              id="shopping-item-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setUnit("");
                setAisle("Other");
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => {
                window.setTimeout(() => setShowSuggestions(false), 150);
              }}
              placeholder="e.g. Bread"
              autoComplete="off"
              required
            />

            {showSuggestions && suggestions.length > 0 && (
              <div className="kitchen-shopping-suggestions">
                {suggestions.map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion.id}
                    onMouseDown={() => selectSuggestion(suggestion)}
                    onClick={() => selectSuggestion(suggestion)}
                  >
                    {suggestion.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <label>
            <span>Quantity</span>
            <input
              type="text"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              placeholder="e.g. 2"
            />
          </label>

          <label>
            <span>Measurement</span>
            <input
              type="text"
              list="shopping-measurement-options"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              placeholder="Choose or type a measurement"
            />
          </label>

          <label>
            <span>Aisle</span>
            <select
              value={aisle || "Other"}
              onChange={(event) => setAisle(event.target.value)}
            >
              {DEFAULT_AISLES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            className="kitchen-primary-button"
            disabled={adding || !name.trim()}
          >
            {adding ? "Adding..." : "Add item"}
          </button>
        </form>
        <datalist id="shopping-measurement-options">
          {[...new Set([
            ...measurementUnits,
            ...DEFAULT_MEASUREMENT_UNITS,
            ...history.map((item) => item.unit).filter(Boolean),
          ])].sort((a, b) => a.localeCompare(b))
            .map((option) => <option key={option} value={option} />)}
        </datalist>
      </section>

      {message && (
        <div className="kitchen-shopping-message" role="status">
          {message}
        </div>
      )}

      {(error || actionError) && (
        <div className="kitchen-shopping-error" role="alert">
          {actionError || error}
        </div>
      )}

      <section className="kitchen-shopping-list-section">
        <div className="kitchen-shopping-progress">
          <div>
            <span>Shopping progress</span>
            <strong>
              {checkedCount} of {totalCount}
            </strong>
          </div>

          <div className="kitchen-shopping-progress-track">
            <span
              style={{
                width: `${
                  totalCount > 0
                    ? (checkedCount / totalCount) * 100
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div className="kitchen-shopping-share">
          <button
            type="button"
            className="kitchen-secondary-button"
            onClick={handleCopyList}
            disabled={totalCount === 0}
          >
            Copy list
          </button>

          <button
            type="button"
            className="kitchen-secondary-button"
            onClick={handleWhatsApp}
            disabled={totalCount === 0}
          >
            WhatsApp
          </button>

          <button
            type="button"
            className="kitchen-secondary-button"
            onClick={handleTextMessage}
            disabled={totalCount === 0}
          >
            Text message
          </button>
        </div>

        {totalCount === 0 ? (
          <div className="kitchen-shopping-empty">
            <div className="kitchen-empty-icon">✓</div>
            <h3>Your shopping list is empty</h3>
            <p>
              Add meals to your calendar or add a manual item above.
            </p>
          </div>
        ) : (
          <div className="kitchen-shopping-groups">
            {groupedItems.map((group) => (
              <section
                className="kitchen-shopping-aisle"
                key={group.aisle}
              >
                <div className="kitchen-shopping-aisle-heading">
                  <h3>{group.aisle}</h3>
                  <span>{group.items.length}</span>
                </div>

                <div className="kitchen-shopping-items">
                  {group.items.map((item) => (
                    <ShoppingItemRow
                      key={item.itemKey}
                      item={item}
                      editing={editingId === item.id && item.type === "manual"}
                      onToggle={() => handleToggle(item)}
                      onDismiss={() => handleDismiss(item)}
                      onEdit={() => beginEdit(item)}
                      onDelete={() => handleDelete(item.id)}
                      editName={editName}
                      editQuantity={editQuantity}
                      editUnit={editUnit}
                      editAisle={editAisle}
                      setEditName={setEditName}
                      setEditQuantity={setEditQuantity}
                      setEditUnit={setEditUnit}
                      setEditAisle={setEditAisle}
                      onSaveEdit={(event) =>
                        handleSaveEdit(event, item.id)
                      }
                      onCancelEdit={() => setEditingId(null)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        <div className="kitchen-shopping-complete">
          <div>
            <h3>Finished shopping?</h3>
            <p>
              Complete this trip to clear manual items and item states.
              Your meal plans and saved item suggestions will remain.
            </p>
          </div>

          <button
            type="button"
            className="kitchen-primary-button"
            onClick={handleCompleteShopping}
            disabled={totalCount === 0}
          >
            Complete shopping list
          </button>
        </div>
      </section>
    </section>
  );
}

function ShoppingItemRow({
  item,
  editing,
  onToggle,
  onDismiss,
  onEdit,
  onDelete,
  editName,
  editQuantity,
  editUnit,
  editAisle,
  setEditName,
  setEditQuantity,
  setEditUnit,
  setEditAisle,
  onSaveEdit,
  onCancelEdit,
}) {
  const [touchStart, setTouchStart] = useState(null);

  function handleTouchStart(event) {
    setTouchStart(event.touches[0].clientX);
  }

  function handleTouchEnd(event) {
    if (touchStart === null) return;

    const touchEnd = event.changedTouches[0].clientX;
    const distance = touchEnd - touchStart;

    if (distance > 75) {
      onDismiss();
    }

    setTouchStart(null);
  }

  if (editing) {
    return (
      <form
        className="kitchen-shopping-edit-form"
        onSubmit={onSaveEdit}
      >
        <label>
          <span>Item</span>
          <input
            value={editName}
            onChange={(event) => setEditName(event.target.value)}
            required
          />
        </label>

        <label>
          <span>Quantity</span>
          <input
            value={editQuantity}
            onChange={(event) => setEditQuantity(event.target.value)}
          />
        </label>

        <label>
          <span>Measurement</span>
          <input
            list="shopping-measurement-options"
            value={editUnit}
            onChange={(event) => setEditUnit(event.target.value)}
          />
        </label>

        <label>
          <span>Aisle</span>
          <select
            value={editAisle || "Other"}
            onChange={(event) => setEditAisle(event.target.value)}
          >
            {DEFAULT_AISLES.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>

        <div className="kitchen-shopping-edit-actions">
          <button type="submit" className="kitchen-primary-button">
            Save
          </button>
          <button
            type="button"
            className="kitchen-secondary-button"
            onClick={onCancelEdit}
          >
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div
      className={`kitchen-shopping-item ${
        item.isChecked ? "is-checked" : ""
      }`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <label className="kitchen-shopping-item-check">
        <input
          type="checkbox"
          checked={item.isChecked}
          onChange={onToggle}
        />
        <span className="kitchen-shopping-checkmark" />
      </label>

      <div className="kitchen-shopping-item-main">
        <div className="kitchen-shopping-item-name">
          {item.name}
          {getItemAmount(item) && (
            <span>{getItemAmount(item)}</span>
          )}
        </div>

        {item.type === "meal" && (
  <div className="kitchen-shopping-item-source">
    {item.mealSources?.length
      ? item.mealSources.join(" · ")
      : item.mealName}
  </div>
)}

        {item.type === "manual" && (
          <div className="kitchen-shopping-item-source">
            Manually added
          </div>
        )}
      </div>

      <div className="kitchen-shopping-item-actions">
        {item.type === "manual" && (
          <>
            <button
              type="button"
              onClick={onEdit}
              aria-label={`Edit ${item.name}`}
              title="Edit"
            >
              Edit
            </button>

            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete ${item.name}`}
              title="Delete"
            >
              Delete
            </button>
          </>
        )}

        {item.type === "meal" && (
  <button
    type="button"
    className="kitchen-shopping-have-button"
    onClick={onDismiss}
    aria-label={`I already have ${item.name}`}
    title="I already have this"
  >
    Have it
  </button>
)}
      </div>
    </div>
  );
}