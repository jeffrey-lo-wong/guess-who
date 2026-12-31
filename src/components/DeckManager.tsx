import { useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Upload,
  Download,
  ImagePlus,
  X,
  Check,
  ArrowLeft,
  Sparkles,
  FileText,
  Link2,
  Palette,
  Play,
} from 'lucide-react';
import type { CardItem, Deck } from '../types';
import { AVATAR_PALETTES, getInitials, getPalette } from '../utils/avatars';
import { compressImageFile, isValidImageUrl } from '../utils/images';
import { makeId } from '../utils/storage';

interface DeckManagerProps {
  decks: Deck[];
  selectedDeckId: string;
  onSelectDeck: (id: string) => void;
  onSaveDecks: (decks: Deck[]) => void;
  onBack: () => void;
  onPreviewDeck?: (deck: Deck) => void;
}

export function DeckManager({
  decks,
  selectedDeckId,
  onSelectDeck,
  onSaveDecks,
  onBack,
  onPreviewDeck,
}: DeckManagerProps) {
  const activeDeck = decks.find((d) => d.id === selectedDeckId) ?? decks[0];
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkReplace, setBulkReplace] = useState(false);
  const [newName, setNewName] = useState('');
  const [urlPromptCardId, setUrlPromptCardId] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [newDeckName, setNewDeckName] = useState('');
  const [creatingDeck, setCreatingDeck] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const photoInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const updateDeck = (updated: Deck) => {
    const next = decks.map((d) => (d.id === updated.id ? { ...updated, updatedAt: Date.now() } : d));
    onSaveDecks(next);
  };

  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newDeckName.trim() || `New Deck ${decks.length + 1}`;
    const created: Deck = {
      id: makeId('deck'),
      name: title,
      cards: [],
      updatedAt: Date.now(),
    };
    onSaveDecks([...decks, created]);
    onSelectDeck(created.id);
    setNewDeckName('');
    setCreatingDeck(false);
    setBulkOpen(true);
    setBulkReplace(true);
  };

  const handleDeleteDeck = (deckId: string) => {
    if (decks.length <= 1) {
      flash('Keep at least one deck.');
      return;
    }
    const next = decks.filter((d) => d.id !== deckId);
    onSaveDecks(next);
    if (deckId === activeDeck.id) {
      onSelectDeck(next[0].id);
    }
    flash('Deck deleted.');
  };

  const handleBulkAdd = () => {
    const rawLines = bulkText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawLines.length === 0) {
      flash('Paste at least one name.');
      return;
    }

    const existingNames = new Set(
      (bulkReplace ? [] : activeDeck.cards).map((c) => c.name.toLowerCase())
    );
    const added: CardItem[] = [];
    let skipped = 0;

    for (const name of rawLines) {
      const key = name.toLowerCase();
      if (existingNames.has(key)) {
        skipped++;
        continue;
      }
      existingNames.add(key);
      added.push({
        id: makeId('card'),
        name,
        colorIndex: (activeDeck.cards.length + added.length) % AVATAR_PALETTES.length,
      });
    }

    updateDeck({
      ...activeDeck,
      isStarter: false,
      cards: bulkReplace ? added : [...activeDeck.cards, ...added],
    });

    setBulkText('');
    setBulkOpen(false);
    setBulkReplace(false);
    flash(
      `Added ${added.length} ${added.length === 1 ? 'name' : 'names'}${
        skipped > 0 ? ` (${skipped} duplicate skipped)` : ''
      }.`
    );
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;
    updateDeck({
      ...activeDeck,
      isStarter: false,
      cards: [
        ...activeDeck.cards,
        {
          id: makeId('card'),
          name: cleaned,
          colorIndex: activeDeck.cards.length % AVATAR_PALETTES.length,
        },
      ],
    });
    setNewName('');
  };

  const handleUpdateCard = (cardId: string, patch: Partial<CardItem>) => {
    updateDeck({
      ...activeDeck,
      isStarter: false,
      cards: activeDeck.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
    });
  };

  const handleDeleteCard = (cardId: string) => {
    updateDeck({
      ...activeDeck,
      isStarter: false,
      cards: activeDeck.cards.filter((c) => c.id !== cardId),
    });
  };

  const handleCycleColor = (card: CardItem) => {
    const current = typeof card.colorIndex === 'number' ? card.colorIndex : 0;
    handleUpdateCard(card.id, { colorIndex: (current + 1) % AVATAR_PALETTES.length });
  };

  const handleUploadPhoto = async (cardId: string, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flash('Please choose an image file.');
      return;
    }
    try {
      const dataUrl = await compressImageFile(file, 260, 0.78);
      handleUpdateCard(cardId, { imageUrl: dataUrl });
      flash('Photo added & compressed!');
    } catch {
      flash('Could not load that image.');
    }
  };

  const handleSaveImageUrl = (cardId: string) => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setUrlPromptCardId(null);
      return;
    }
    if (!isValidImageUrl(trimmed)) {
      flash('Enter a valid http(s) image URL.');
      return;
    }
    handleUpdateCard(cardId, { imageUrl: trimmed });
    setUrlPromptCardId(null);
    setUrlInput('');
    flash('Image URL saved!');
  };

  const handleExportDeck = () => {
    const blob = new Blob([JSON.stringify(activeDeck, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDeck.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'guess-who-deck'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported deck JSON.');
  };

  const handleImportDeck = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<Deck>;
      if (!parsed.cards || !Array.isArray(parsed.cards)) {
        flash('Invalid deck file format.');
        return;
      }
      const imported: Deck = {
        id: makeId('deck'),
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Imported Deck',
        cards: parsed.cards
          .filter((c) => c && typeof c.name === 'string' && c.name.trim())
          .map((c, idx) => ({
            id: makeId('card'),
            name: c.name.trim(),
            imageUrl: typeof c.imageUrl === 'string' ? c.imageUrl : undefined,
            colorIndex: typeof c.colorIndex === 'number' ? c.colorIndex : idx % AVATAR_PALETTES.length,
          })),
        updatedAt: Date.now(),
      };
      onSaveDecks([...decks, imported]);
      onSelectDeck(imported.id);
      flash(`Imported "${imported.name}" (${imported.cards.length} cards).`);
    } catch {
      flash('Could not parse that JSON file.');
    }
  };

  const photosCount = activeDeck.cards.filter((c) => Boolean(c.imageUrl)).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#2A2421]/10 bg-white text-[#2A2421] shadow-2xs transition hover:bg-[#F2EAE0] cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#2A2421] sm:text-3xl">
              Your Decks
            </h1>
            <p className="text-xs text-[#6E6259] sm:text-sm">
              Paste your list of names and add optional photos. Everything saves in your browser.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              handleImportDeck(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2421]/10 bg-white px-3 py-2 text-xs font-semibold text-[#2A2421] transition hover:bg-[#F2EAE0] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={handleExportDeck}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2421]/10 bg-white px-3 py-2 text-xs font-semibold text-[#2A2421] transition hover:bg-[#F2EAE0] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          {onPreviewDeck && activeDeck.cards.length >= 2 && (
            <button
              type="button"
              onClick={() => onPreviewDeck(activeDeck)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#5E8068] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#486551] cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Test Board
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 animate-pop-in rounded-full bg-[#2A2421] px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Sidebar: saved decks */}
        <aside className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
              Saved Decks ({decks.length})
            </span>
            <button
              type="button"
              onClick={() => setCreatingDeck(true)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#D96548] hover:text-[#BA4E34] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          {creatingDeck && (
            <form
              onSubmit={handleCreateDeck}
              className="rounded-2xl border border-[#D96548]/30 bg-white p-3 paper-shadow space-y-2"
            >
              <input
                autoFocus
                type="text"
                value={newDeckName}
                onChange={(e) => setNewDeckName(e.target.value)}
                placeholder="Deck name (e.g. College Crew)"
                className="w-full rounded-lg border border-[#2A2421]/12 px-2.5 py-1.5 text-xs focus:border-[#D96548] focus:outline-none"
              />
              <div className="flex gap-1.5">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-[#D96548] py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingDeck(false)}
                  className="rounded-lg border border-[#2A2421]/12 px-2.5 py-1.5 text-xs font-semibold text-[#6E6259] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="space-y-1.5">
            {decks.map((deck) => {
              const isSelected = deck.id === activeDeck.id;
              return (
                <div
                  key={deck.id}
                  onClick={() => onSelectDeck(deck.id)}
                  className={`group flex cursor-pointer items-center justify-between gap-2 rounded-2xl border p-3 transition ${
                    isSelected
                      ? 'border-[#D96548] bg-white paper-shadow'
                      : 'border-[#2A2421]/8 bg-white/60 hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-[#2A2421]">{deck.name}</span>
                      {deck.isStarter && (
                        <span className="shrink-0 rounded-full bg-[#E6A94C]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#7A500B]">
                          Sample
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6E6259]">
                      {deck.cards.length} {deck.cards.length === 1 ? 'name' : 'names'}
                    </div>
                  </div>
                  {decks.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteDeck(deck.id);
                      }}
                      className="rounded-lg p-1.5 text-[#6E6259]/50 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 cursor-pointer"
                      title="Delete deck"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main deck editor */}
        <section className="rounded-3xl border border-[#2A2421]/10 bg-white/90 p-4 sm:p-6 paper-shadow space-y-5">
          {/* Deck title & stats */}
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2421]/8 pb-4">
            <div className="min-w-0 w-full flex-1 basis-[240px]">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#6E6259]">
                Deck Name
              </label>
              <input
                type="text"
                value={activeDeck.name}
                onChange={(e) => updateDeck({ ...activeDeck, name: e.target.value, isStarter: false })}
                className="mt-1 w-full max-w-md rounded-xl border border-transparent bg-[#FAF6F0] px-3 py-2 font-display text-xl font-bold text-[#2A2421] transition hover:border-[#2A2421]/10 focus:border-[#D96548] focus:bg-white focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#6E6259]">
                <span>
                  <strong className="text-[#2A2421]">{activeDeck.cards.length}</strong> cards
                </span>
                <span>·</span>
                <span>
                  <strong className="text-[#2A2421]">{photosCount}</strong> with photos
                </span>
                {activeDeck.isStarter && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#B67610]">
                      <Sparkles className="h-3 w-3" />
                      Replace with your own list anytime
                    </span>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBulkOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D96548] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#BA4E34] cursor-pointer"
            >
              <FileText className="h-4 w-4" />
              {bulkOpen ? 'Close Paste Box' : 'Paste List of Names'}
            </button>
          </div>

          {/* Bulk paste drawer */}
          {bulkOpen && (
            <div className="animate-pop-in rounded-2xl border border-[#D96548]/25 bg-[#FAF6F0] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#2A2421]">Paste your names</h3>
                  <p className="text-xs text-[#6E6259]">
                    One name per line, or separated by commas. Duplicates are skipped automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="rounded-lg p-1 text-[#6E6259] hover:bg-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Alex\nSam\nJordan\nTaylor\n...'}
                className="w-full rounded-xl border border-[#2A2421]/12 bg-white p-3 text-sm text-[#2A2421] placeholder:text-[#6E6259]/50 focus:border-[#D96548] focus:outline-none focus:ring-2 focus:ring-[#D96548]/15"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2A2421]">
                  <input
                    type="checkbox"
                    checked={bulkReplace}
                    onChange={(e) => setBulkReplace(e.target.checked)}
                    className="h-4 w-4 rounded border-[#2A2421]/20 accent-[#D96548]"
                  />
                  Replace existing cards in this deck
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBulkAdd}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#D96548] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#BA4E34] cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {bulkReplace ? 'Replace Cards' : 'Add Names'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Add single card */}
          <form onSubmit={handleAddSingle} className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Quick-add one name…"
              className="min-w-0 flex-1 rounded-xl border border-[#2A2421]/12 bg-[#FAF6F0]/60 px-3.5 py-2.5 text-sm text-[#2A2421] placeholder:text-[#6E6259]/60 focus:border-[#D96548] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D96548]/15"
            />
            <button
              type="submit"
              disabled={!newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2421]/12 bg-white px-4 py-2.5 text-xs font-bold text-[#2A2421] transition hover:bg-[#F2EAE0] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          {/* Cards grid */}
          {activeDeck.cards.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[#2A2421]/12 bg-[#FAF6F0]/50 py-14 text-center px-4">
              <p className="font-display text-xl font-bold text-[#2A2421]">This deck is empty</p>
              <p className="mt-1 text-xs text-[#6E6259]">
                Click “Paste List of Names” above to drop in your whole list at once!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {activeDeck.cards.map((card) => {
                const palette = getPalette(card.name, card.colorIndex);
                const isUrlOpen = urlPromptCardId === card.id;
                return (
                  <div
                    key={card.id}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#2A2421]/10 bg-white transition hover:border-[#2A2421]/20 paper-shadow"
                  >
                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id)}
                      title="Remove card"
                      className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#6E6259] opacity-90 shadow-xs transition hover:bg-rose-50 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>

                    {/* Preview avatar / photo */}
                    <div
                      className="relative flex aspect-square items-center justify-center overflow-hidden"
                      style={{ backgroundColor: palette.bg }}
                    >
                      {card.imageUrl ? (
                        <img
                          src={card.imageUrl}
                          alt={card.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-[58%] aspect-square items-center justify-center rounded-full border-2 bg-white shadow-inner"
                          style={{ borderColor: palette.ring, color: palette.text }}
                        >
                          <span className="font-display text-2xl font-bold">
                            {getInitials(card.name)}
                          </span>
                        </div>
                      )}

                      {/* Hidden file input */}
                      <input
                        ref={(el) => {
                          photoInputRefs.current[card.id] = el;
                        }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleUploadPhoto(card.id, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />

                      {/* Photo action bar */}
                      <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-center gap-1 rounded-xl bg-[#2A2421]/65 p-1 backdrop-blur-xs opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition">
                        <button
                          type="button"
                          onClick={() => photoInputRefs.current[card.id]?.click()}
                          title="Upload photo"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-white hover:bg-white/20 cursor-pointer"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUrlPromptCardId(isUrlOpen ? null : card.id);
                            setUrlInput(card.imageUrl?.startsWith('http') ? card.imageUrl : '');
                          }}
                          title="Paste image URL"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-white hover:bg-white/20 cursor-pointer"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                        </button>
                        {!card.imageUrl && (
                          <button
                            type="button"
                            onClick={() => handleCycleColor(card)}
                            title="Change card color"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-white hover:bg-white/20 cursor-pointer"
                          >
                            <Palette className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {card.imageUrl && (
                          <button
                            type="button"
                            onClick={() => handleUpdateCard(card.id, { imageUrl: undefined })}
                            title="Remove photo"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-200 hover:bg-rose-500/40 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Optional URL inline input */}
                    {isUrlOpen && (
                      <div className="flex gap-1 border-t border-[#2A2421]/8 bg-[#FAF6F0] p-1.5">
                        <input
                          autoFocus
                          type="url"
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          placeholder="https://..."
                          className="min-w-0 flex-1 rounded-md border border-[#2A2421]/12 bg-white px-2 py-1 text-[11px] focus:border-[#D96548] focus:outline-none"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveImageUrl(card.id);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveImageUrl(card.id)}
                          className="rounded-md bg-[#D96548] px-2 text-[10px] font-bold text-white cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    )}

                    {/* Editable name */}
                    <input
                      type="text"
                      value={card.name}
                      onChange={(e) => handleUpdateCard(card.id, { name: e.target.value })}
                      className="w-full border-t border-[#2A2421]/6 bg-white px-2.5 py-2 text-center text-xs font-bold text-[#2A2421] focus:bg-[#FAF6F0] focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
