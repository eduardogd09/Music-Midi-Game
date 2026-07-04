import { PlaygroundInputs, PlaygroundState, createPlaygroundState } from "./State";
import { emptyState, escapeHtml, keyValue, panel, tagList } from "./Components/Panel";
import { MusicWorkspace } from "../workspace/MusicWorkspace";
import { MidiPanelController } from "./midi/MidiPanelController";
import { MidiPanelState } from "./midi/MidiPanelState";
import { ChordTrainingController } from "../training/ChordTrainingController";
import { ChordTrainingState } from "../training/ChordTrainingTypes";
import { ChordChangeTrainingController } from "../training/chord-changes/ChordChangeTrainingController";
import {
  ChordChangeTrainingState,
  ChordTransitionResult,
} from "../training/chord-changes/ChordChangeTrainingTypes";
import { ScaleTrainingController } from "../training/scales/ScaleTrainingController";
import {
  ScaleDirection,
  ScaleNoteAttempt,
  ScaleTrainingState,
} from "../training/scales/ScaleTrainingTypes";
import { AudioController } from "../audio/AudioController";
import { OscillatorWaveform } from "../audio/AudioTypes";

type InputHandler = (inputs: PlaygroundInputs) => void;

export class Renderer {
  constructor(
    private readonly root: HTMLElement,
    private readonly workspace: MusicWorkspace,
    private readonly midiPanelController?: MidiPanelController,
    private readonly chordTrainingController?: ChordTrainingController,
    private readonly chordChangeTrainingController?: ChordChangeTrainingController,
    private readonly scaleTrainingController?: ScaleTrainingController,
    private readonly audioController?: AudioController,
  ) {}

  mount(): void {
    this.workspace.subscribe(() => {
      this.render();
    });
    this.midiPanelController?.subscribe(() => {
      this.render();
    });
    this.chordTrainingController?.subscribe(() => {
      this.render();
    });
    this.chordChangeTrainingController?.subscribe(() => {
      this.render();
    });
    this.scaleTrainingController?.subscribe(() => {
      this.render();
    });
    this.audioController?.subscribe(() => {
      this.render();
    });
    this.render();
  }

  private render(): void {
    const state = createPlaygroundState(this.workspace);

    this.root.innerHTML = `
      <main class="playground-shell">
        <header class="topbar">
          <div>
            <p class="eyebrow">Music Engine</p>
            <h1>Music Playground</h1>
          </div>
          <p class="topbar-copy">Laboratorio para explorar notas, acordes, escalas e tonalidades em tempo real.</p>
        </header>
        <section class="workspace">
          ${this.renderMidiPanel()}
          ${this.renderAudioPanel()}
          ${this.renderChordTrainingPanel(state)}
          ${this.renderChordChangeTrainingPanel(state)}
          ${this.renderScaleTrainingPanel()}
          ${this.renderNotesPanel(state)}
          ${this.renderDetectedChordPanel(state)}
          ${this.renderAnalysisPanel(state)}
          ${this.renderCompatibleScalesPanel(state)}
          ${this.renderCompatibleKeysPanel(state)}
          ${this.renderInfoPanel(state)}
          ${this.renderSerializationPanel(state)}
          ${this.renderChordBuilderPanel(state)}
          ${this.renderScaleBuilderPanel(state)}
          ${this.renderKeyBuilderPanel(state)}
        </section>
      </main>
    `;

    this.bindEvents((inputs) => this.dispatchInputs(inputs));
    this.bindMidiEvents();
    this.bindAudioEvents();
    this.bindTrainingEvents();
    this.bindChordChangeTrainingEvents();
    this.bindScaleTrainingEvents();
  }

  private renderChordTrainingPanel(state: PlaygroundState): string {
    if (!this.chordTrainingController) {
      return "";
    }

    const training = this.chordTrainingController.getState();
    const attempt = training.lastAttempt;
    const target = training.target;
    const statusNotice = renderTrainingNotice(training);
    const playedNotes = attempt?.playedNotes.map((note) => note.toString()).join(" ") || state.parsedNotes.map((note) => note.toString()).join(" ");
    const body =
      training.status === "idle"
        ? `
          <p class="hint">Receba um acorde-alvo e toque no MIDI ou digite notas no painel de notas.</p>
          <div class="button-row">
            <button type="button" class="action-button" data-training-action="start">Iniciar treino</button>
          </div>
        `
        : `
          <p class="eyebrow">Toque</p>
          <div class="result-title">${escapeHtml(target?.label ?? "-")}</div>
          ${statusNotice}
          ${keyValue("Tempo", formatResponseTime(attempt?.responseTimeMs ?? null))}
          ${keyValue("Pontuacao", String(training.score))}
          ${keyValue("Sequencia", String(training.streak))}
          <h3>Notas tocadas</h3>
          ${playedNotes ? tagList(playedNotes.split(" ")) : emptyState("Nenhuma nota tocada.")}
          <h3>Faltando</h3>
          ${attempt?.missingPitchClasses.length ? tagList(attempt.missingPitchClasses.map(formatPitchClass)) : tagList(["nenhuma"])}
          <h3>Excedentes</h3>
          ${attempt?.extraPitchClasses.length ? tagList(attempt.extraPitchClasses.map(formatPitchClass)) : tagList(["nenhuma"])}
          <div class="button-row">
            <button type="button" class="action-button" data-training-action="start">Iniciar</button>
            <button type="button" class="action-button" data-training-action="next">Proximo</button>
            <button type="button" class="action-button" data-training-action="reset">Reiniciar</button>
            <button type="button" class="action-button" data-training-action="end">Encerrar</button>
          </div>
        `;

    return panel("Treino de Acordes", body);
  }

  private renderChordChangeTrainingPanel(state: PlaygroundState): string {
    if (!this.chordChangeTrainingController) {
      return "";
    }

    const training = this.chordChangeTrainingController.getState();
    const sequences = this.chordChangeTrainingController.getAvailableSequences();
    const selectedSequenceId = this.chordChangeTrainingController.getSelectedSequenceId();
    const attempt = training.currentAttempt;
    const playedNotes =
      attempt?.playedNotes.map((note) => note.toString()).join(" ") ||
      state.parsedNotes.map((note) => note.toString()).join(" ");
    const sequenceOptions = sequences
      .map(
        (sequence) => `
          <option value="${escapeHtml(sequence.id)}" ${sequence.id === selectedSequenceId ? "selected" : ""}>
            ${escapeHtml(sequence.label)}
          </option>
        `,
      )
      .join("");

    if (training.status === "completed") {
      const summary = training.summary;
      const body = `
        <div class="notice success">Treino concluido.</div>
        ${keyValue("Tempo medio", formatResponseTime(summary?.averageTransitionMs ?? null))}
        ${keyValue("Precisao", formatPercent(summary?.accuracy ?? 1))}
        ${keyValue("Tentativas incorretas", String(summary?.totalIncorrectAttempts ?? 0))}
        <h3>Sequencia</h3>
        ${renderChordChangeSequenceFlow(training)}
        <h3>Melhor</h3>
        ${renderTransitionSummary(summary?.fastestTransition ?? null)}
        <h3>Mais lenta</h3>
        ${renderTransitionSummary(summary?.slowestTransition ?? null)}
        <h3>Trocas</h3>
        ${renderTransitionList(training)}
        <div class="button-row">
          <button type="button" class="action-button" data-chord-change-action="repeat">Repetir</button>
          <button type="button" class="action-button" data-chord-change-action="reset">Escolher outra sequencia</button>
        </div>
      `;

      return panel("Treino de Troca de Acordes", body);
    }

    const body =
      training.status === "idle"
        ? `
          <label class="field">
            <span>Sequencia</span>
            <select data-chord-change-action="select-sequence">
              ${sequenceOptions}
            </select>
          </label>
          <p class="hint">Toque a sequencia em ordem usando MIDI ou entrada manual.</p>
          <div class="button-row">
            <button type="button" class="action-button" data-chord-change-action="start">Iniciar</button>
          </div>
        `
        : `
          ${renderChordChangeNotice(training)}
          ${renderChordChangeTargetStrip(training)}
          <h3>Sequencia</h3>
          ${renderChordChangeSequenceFlow(training)}
          ${keyValue("Progresso", `${Math.min(training.currentIndex + 1, training.sequence.length)} de ${training.sequence.length}`)}
          ${keyValue("Tempo atual", formatCurrentTransitionTime(training))}
          ${keyValue("Tentativas incorretas", String(training.totalIncorrectAttempts))}
          <h3>Notas tocadas</h3>
          ${playedNotes ? tagList(playedNotes.split(" ")) : emptyState("Nenhuma nota tocada.")}
          <h3>Acorde detectado</h3>
          ${tagList([attempt?.detectedChord?.toSymbol() ?? state.detectedChord?.toSymbol() ?? "-"])}
          <h3>Faltando</h3>
          ${attempt?.missingPitchClasses.length ? tagList(attempt.missingPitchClasses.map(formatPitchClass)) : tagList(["nenhuma"])}
          <h3>Excedentes</h3>
          ${attempt?.extraPitchClasses.length ? tagList(attempt.extraPitchClasses.map(formatPitchClass)) : tagList(["nenhuma"])}
          <div class="button-row">
            <button type="button" class="action-button" data-chord-change-action="start">Reiniciar</button>
            <button type="button" class="action-button" data-chord-change-action="end">Encerrar</button>
          </div>
        `;

    return panel("Treino de Troca de Acordes", body);
  }

  private renderScaleTrainingPanel(): string {
    if (!this.scaleTrainingController) {
      return "";
    }

    const training = this.scaleTrainingController.getState();
    const config = this.scaleTrainingController.getConfig();
    const scales = this.scaleTrainingController.getAvailableScales();
    const manualError = this.scaleTrainingController.getManualError();
    const scaleOptions = scales
      .map(
        (scale) => `
          <option value="${escapeHtml(scale.id)}" ${scale.id === config.scaleId ? "selected" : ""}>
            ${escapeHtml(scale.label)}
          </option>
        `,
      )
      .join("");
    const setupControls = `
      <div class="control-grid">
        <label class="field">
          <span>Escala</span>
          <select data-scale-training-field="scaleId">
            ${scaleOptions}
          </select>
        </label>
        ${selectRawField("Direcao", "direction", scaleDirectionOptions(), config.direction)}
        ${selectRawField("Oitava inicial", "startOctave", ["2", "3", "4", "5"], String(config.startOctave))}
        ${selectRawField("Extensao", "octaves", [{ value: "1", label: "1 oitava" }, { value: "2", label: "2 oitavas" }], String(config.octaves))}
      </div>
    `;

    if (training.status === "completed") {
      const summary = training.summary;
      const body = `
        <div class="notice success">Escala concluida!</div>
        ${keyValue("Tempo total", formatResponseTime(summary?.totalTimeMs ?? null))}
        ${keyValue("Precisao", formatPercent(summary?.accuracy ?? 1))}
        ${keyValue("Intervalo medio", formatMilliseconds(summary?.averageIntervalMs ?? null))}
        ${keyValue("Regularidade", summary?.timingConsistency === null || summary?.timingConsistency === undefined ? "-" : formatPercent(summary.timingConsistency / 100))}
        ${renderScaleSequence(training)}
        <div class="button-row">
          <button type="button" class="action-button" data-scale-training-action="repeat">Repetir</button>
          <button type="button" class="action-button" data-scale-training-action="reset">Escolher outra escala</button>
        </div>
      `;

      return panel("Treino de Escalas", body);
    }

    const body =
      training.status === "idle"
        ? `
          ${setupControls}
          <p class="hint">Toque uma escala nota por nota via MIDI ou envie notas manualmente.</p>
          <div class="button-row">
            <button type="button" class="action-button" data-scale-training-action="start">Iniciar</button>
          </div>
        `
        : `
          ${renderScaleNotice(training)}
          ${keyValue("Toque", `${training.target?.scale.toString() ?? "-"} · ${formatScaleDirection(training.target?.direction ?? "ascending")}`)}
          <p class="eyebrow">Esperada agora</p>
          <div class="result-title">${escapeHtml(training.target?.expectedNotes[training.currentIndex]?.toString() ?? "-")}</div>
          ${keyValue("Progresso", `${Math.min(training.currentIndex + 1, training.target?.expectedNotes.length ?? 0)} de ${training.target?.expectedNotes.length ?? 0}`)}
          ${keyValue("Ultima nota", formatLastScaleAttempt(training.attempts))}
          ${keyValue("Erros", String(training.attempts.filter((attempt) => !attempt.correct).length))}
          ${keyValue("Tempo", formatScaleElapsed(training))}
          ${renderScaleSequence(training)}
          <div class="control-grid">
            <label class="field">
              <span>Entrada manual</span>
              <input data-scale-training-manual-note spellcheck="false" placeholder="C4" />
            </label>
            <label class="field">
              <span>&nbsp;</span>
              <button type="button" class="action-button" data-scale-training-action="submit-manual">Enviar nota</button>
            </label>
          </div>
          ${manualError ? `<div class="notice warning">${escapeHtml(manualError)}</div>` : ""}
          <div class="button-row">
            <button type="button" class="action-button" data-scale-training-action="start">Reiniciar</button>
            <button type="button" class="action-button" data-scale-training-action="end">Encerrar</button>
          </div>
        `;

    return panel("Treino de Escalas", body);
  }

  private renderMidiPanel(): string {
    if (!this.midiPanelController) {
      return "";
    }

    const midi = this.midiPanelController.getState();
    const inputOptions = midi.inputs
      .map(
        (input) => `
          <option value="${escapeHtml(input.id)}" ${input.id === midi.selectedInputId ? "selected" : ""}>
            ${escapeHtml(input.manufacturer ? `${input.name} (${input.manufacturer})` : input.name)}
          </option>
        `,
      )
      .join("");
    const notes = midi.activeNotes
      .map(
        (note) => `
          <article class="list-item split">
            <strong>${escapeHtml(note.name)}</strong>
            <span>MIDI ${note.noteNumber} · vel. ${note.velocity}</span>
          </article>
        `,
      )
      .join("");
    const deviceControl =
      midi.inputs.length > 0
        ? `
          <label class="field">
            <span>Dispositivo</span>
            <select data-midi-action="select-input">
              ${inputOptions}
            </select>
          </label>
        `
        : "";
    const body = `
      ${keyValue("Status", formatMidiStatus(midi.status))}
      ${
        midi.errorMessage
          ? `<div class="notice warning">
              ${midi.errorStep ? `${keyValue("Etapa", midi.errorStep)}` : ""}
              ${midi.errorName ? `${keyValue("Erro", midi.errorName)}` : ""}
              ${keyValue("Mensagem", midi.errorMessage)}
            </div>`
          : `<p class="hint">Use um teclado ou controlador MIDI para tocar notas.</p>`
      }
      ${deviceControl}
      <div class="button-row">
        <button type="button" class="action-button" data-midi-action="initialize">Ativar MIDI</button>
        <button type="button" class="action-button" data-midi-action="refresh">Atualizar</button>
        <button type="button" class="action-button" data-midi-action="disconnect">Desconectar</button>
        <button type="button" class="action-button secondary-action" data-midi-action="clear">Limpar notas presas</button>
      </div>
      <h3>Notas pressionadas</h3>
      ${notes || emptyState("Nenhuma nota pressionada.")}
    `;

    return panel("MIDI", body);
  }

  private renderAudioPanel(): string {
    if (!this.audioController) {
      return "";
    }

    const audio = this.audioController.getState();
    const body = `
      ${keyValue("Audio", audio.enabled ? "Ativo" : "Desligado")}
      ${keyValue("Contexto", formatAudioContextState(audio.contextState))}
      ${keyValue("Vozes ativas", String(audio.activeVoiceCount))}
      ${
        audio.errorMessage
          ? `<div class="notice warning">${escapeHtml(audio.errorMessage)}</div>`
          : `<p class="hint">Ative o audio e toque seu controlador MIDI para ouvir o sintetizador.</p>`
      }
      <div class="button-row">
        <button type="button" class="action-button" data-audio-action="toggle">
          ${audio.enabled ? "Desligar audio" : "Ativar audio"}
        </button>
        <button type="button" class="action-button secondary-action" data-audio-action="all-notes-off">
          Parar todos os sons
        </button>
      </div>
      <label class="field">
        <span>Volume</span>
        <input type="range" min="0" max="1" step="0.01" value="${audio.masterVolume}" data-audio-action="volume" />
      </label>
      <label class="field">
        <span>Timbre</span>
        <select data-audio-action="waveform">
          ${waveformOptions()
            .map(
              (option) => `
                <option value="${option.value}" ${audio.waveform === option.value ? "selected" : ""}>
                  ${option.label}
                </option>
              `,
            )
            .join("")}
        </select>
      </label>
    `;

    return panel("Audio", body);
  }

  private renderNotesPanel(state: PlaygroundState): string {
    const body = `
      <label class="field">
        <span>Notas</span>
        <input data-field="notesText" value="${escapeHtml(state.inputs.notesText)}" spellcheck="false" />
      </label>
      <p class="hint">Exemplos: C E G, E G C, Gb Bb Db, C3 E5 G7.</p>
      ${
        state.noteError
          ? `<div class="notice warning">${escapeHtml(state.noteError)}</div>`
          : `<div class="notice success">${state.parsedNotes.length} nota(s), ${state.duplicateNoteCount} repeticao(oes) ignorada(s).</div>`
      }
    `;

    return panel("1. Notas", body);
  }

  private renderDetectedChordPanel(state: PlaygroundState): string {
    if (!state.detectedChord) {
      return panel("2. Acorde Detectado", emptyState("Digite um conjunto de notas reconhecivel."));
    }

    const chord = state.detectedChord;
    const body = `
      <div class="result-title">${escapeHtml(chord.toSymbol())}</div>
      ${keyValue("Notas", chord.notes.map((note) => note.toString()).join(" "))}
      ${keyValue("Fundamental", chord.root.toString())}
      ${keyValue("Baixo", chord.bass.toString())}
      ${keyValue("Inversao", formatInversion(chord.inversion))}
      ${keyValue("Qualidade", formatQuality(chord.quality))}
    `;

    return panel("2. Acorde Detectado", body);
  }

  private renderAnalysisPanel(state: PlaygroundState): string {
    const analysis = state.snapshot.lastAnalysis.tonal;

    if (!analysis) {
      return panel("Análise Musical", emptyState("Selecione uma tonalidade e toque ou construa um acorde."));
    }

    const body = `
      ${keyValue("Acorde", analysis.chord.toSymbol())}
      ${keyValue("Tom", analysis.key.name)}
      ${keyValue("Grau", analysis.degree ?? "-")}
      ${keyValue("Cifra romana", analysis.romanNumeral ?? "-")}
      ${keyValue("Função", formatHarmonicFunction(analysis.harmonicFunction))}
      ${keyValue("Diatônico", analysis.isDiatonic ? "Sim" : "Não")}
      ${keyValue("Resolução esperada", analysis.expectedResolution?.toString() ?? "-")}
      ${keyValue("Confiança", formatConfidence(analysis.confidence))}
      ${
        analysis.secondaryDominant
          ? `<div class="notice success">Dominante secundária: ${escapeHtml(analysis.secondaryDominant.romanNumeral)} resolve em ${escapeHtml(analysis.secondaryDominant.expectedResolution?.toString() ?? "-")}.</div>`
          : ""
      }
      ${
        analysis.modalBorrowing
          ? `<div class="notice success">Empréstimo modal: ${escapeHtml(analysis.modalBorrowing.borrowedDegree)} ${escapeHtml(analysis.modalBorrowing.description)}.</div>`
          : ""
      }
    `;

    return panel("Análise Musical", body);
  }

  private renderCompatibleScalesPanel(state: PlaygroundState): string {
    const items = state.compatibleScales
      .slice(0, 16)
      .map(
        (scale) => `
          <article class="list-item">
            <strong>${escapeHtml(scale.toString())}</strong>
            <span>${escapeHtml(scale.notes.map((note) => note.toString()).join(" "))}</span>
          </article>
        `,
      )
      .join("");

    return panel("3. Escalas Compativeis", items || emptyState("Nenhuma escala implementada contem este acorde."));
  }

  private renderCompatibleKeysPanel(state: PlaygroundState): string {
    const items = state.compatibleKeys
      .slice(0, 18)
      .map(
        (analysis) => `
          <article class="list-item split">
            <div>
              <strong>${escapeHtml(analysis.key.name)}</strong>
              <span>${escapeHtml(analysis.degree ?? "-")}</span>
            </div>
            <span class="${analysis.diatonic ? "status-ok" : "status-bad"}">
              ${analysis.diatonic ? "Diatonico OK" : "Nao diatonico"}
            </span>
          </article>
        `,
      )
      .join("");

    return panel("4. Tonalidades Compativeis", items || emptyState("Nenhuma tonalidade candidata encontrada."));
  }

  private renderInfoPanel(state: PlaygroundState): string {
    const body = `
      <h3>Pitch Classes</h3>
      ${tagList(state.pitchClasses.map(String))}
      <h3>Intervalos</h3>
      ${tagList(state.detectedIntervals)}
    `;

    return panel("5. Informacoes", body);
  }

  private renderSerializationPanel(state: PlaygroundState): string {
    const source = state.detectedChord?.toJSON() ?? { error: state.noteError ?? "Sem acorde detectado." };

    return panel("6. Serializacao", `<pre>${escapeHtml(JSON.stringify(source, null, 2))}</pre>`);
  }

  private renderChordBuilderPanel(state: PlaygroundState): string {
    const result = state.builtChord.ok
      ? renderChordSummary(state.builtChord.value)
      : `<div class="notice warning">${escapeHtml(state.builtChord.error)}</div>`;
    const body = `
      <div class="control-grid">
        ${selectField(
          "Nivel",
          "educationLevel",
          [
            { label: "Iniciante", value: "beginner" },
            { label: "Intermediario", value: "intermediate" },
            { label: "Avancado", value: "advanced" },
          ],
          state.inputs.educationLevel,
        )}
        ${selectField("Nota", "chordRootLetter", state.options.noteLetters, state.inputs.chordRootLetter)}
        ${selectField("Acidente", "chordAccidental", state.options.accidentals, state.inputs.chordAccidental)}
        ${selectField("Qualidade", "chordQuality", state.options.chordQualities, state.inputs.chordQuality)}
        ${selectField("Extensao", "chordExtension", state.options.chordExtensions, state.inputs.chordExtension)}
        ${selectField("Alteracao", "chordAlteration", state.options.chordAlterations, state.inputs.chordAlteration)}
        ${selectField(
          "Baixo",
          "chordBassMode",
          [
            { label: "Sem slash", value: "none" },
            { label: "Slash chord", value: "slash" },
          ],
          state.inputs.chordBassMode,
        )}
        ${selectField("Nota do baixo", "chordBassLetter", state.options.noteLetters, state.inputs.chordBassLetter)}
        ${selectField(
          "Acidente do baixo",
          "chordBassAccidental",
          state.options.accidentals,
          state.inputs.chordBassAccidental,
        )}
      </div>
      ${result}
    `;

    return panel("Playground de Construcao", body);
  }

  private renderScaleBuilderPanel(state: PlaygroundState): string {
    const result = state.builtScale.ok
      ? renderScaleSummary(state.builtScale.value)
      : `<div class="notice warning">${escapeHtml(state.builtScale.error)}</div>`;
    const body = `
      <div class="control-grid">
        ${selectField("Nota", "scaleRootLetter", state.options.noteLetters, state.inputs.scaleRootLetter)}
        ${selectField("Acidente", "scaleAccidental", state.options.accidentals, state.inputs.scaleAccidental)}
        ${selectField("Tipo", "scaleType", state.options.scaleTypes, state.inputs.scaleType)}
      </div>
      ${result}
    `;

    return panel("Playground de Escalas", body);
  }

  private renderKeyBuilderPanel(state: PlaygroundState): string {
    const result = state.builtKey.ok
      ? renderKeySummary(state.builtKey.value)
      : `<div class="notice warning">${escapeHtml(state.builtKey.error)}</div>`;
    const body = `
      <div class="control-grid">
        ${selectField("Tonica", "keyTonicLetter", state.options.noteLetters, state.inputs.keyTonicLetter)}
        ${selectField("Acidente", "keyAccidental", state.options.accidentals, state.inputs.keyAccidental)}
        ${selectField("Modo", "keyMode", state.options.keyModes, state.inputs.keyMode)}
      </div>
      ${result}
    `;

    return panel("Playground de Tonalidade", body);
  }

  private bindEvents(onChange: InputHandler): void {
    this.root.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-field]").forEach((element) => {
      element.addEventListener("input", () => {
        onChange({
          ...this.workspace.getSnapshot().intent,
          [element.dataset.field ?? ""]: element.value,
        });
      });
    });
  }

  private bindMidiEvents(): void {
    if (!this.midiPanelController) {
      return;
    }

    this.root.querySelectorAll<HTMLElement>("[data-midi-action]").forEach((element) => {
      const action = element.dataset.midiAction;

      if (action === "initialize") {
        element.addEventListener("click", () => {
          void this.midiPanelController?.initialize();
        });
      }

      if (action === "refresh") {
        element.addEventListener("click", () => {
          this.midiPanelController?.refreshInputs();
        });
      }

      if (action === "disconnect") {
        element.addEventListener("click", () => {
          void this.midiPanelController?.disconnect();
        });
      }

      if (action === "clear") {
        element.addEventListener("click", () => {
          this.midiPanelController?.clearNotes();
        });
      }

      if (action === "select-input") {
        element.addEventListener("input", () => {
          const value = element instanceof HTMLSelectElement ? element.value : "";
          if (value) {
            void this.midiPanelController?.selectInput(value);
          }
        });
      }
    });
  }

  private bindAudioEvents(): void {
    if (!this.audioController) {
      return;
    }

    this.root.querySelectorAll<HTMLElement>("[data-audio-action]").forEach((element) => {
      const action = element.dataset.audioAction;

      if (action === "toggle") {
        element.addEventListener("click", () => {
          const enabled = this.audioController?.getState().enabled ?? false;
          void this.audioController?.setEnabled(!enabled);
        });
      }

      if (action === "all-notes-off") {
        element.addEventListener("click", () => this.audioController?.allNotesOff());
      }

      if (action === "volume") {
        element.addEventListener("input", () => {
          const value = element instanceof HTMLInputElement ? Number(element.value) : 0;
          this.audioController?.setVolume(value);
        });
      }

      if (action === "waveform") {
        element.addEventListener("input", () => {
          const value = element instanceof HTMLSelectElement ? element.value : "sine";
          this.audioController?.setWaveform(value as OscillatorWaveform);
        });
      }
    });
  }

  private bindTrainingEvents(): void {
    if (!this.chordTrainingController) {
      return;
    }

    this.root.querySelectorAll<HTMLElement>("[data-training-action]").forEach((element) => {
      const action = element.dataset.trainingAction;

      if (action === "start") {
        element.addEventListener("click", () => {
          this.scaleTrainingController?.end();
          this.chordChangeTrainingController?.end();
          this.chordTrainingController?.startTraining();
        });
      }

      if (action === "next") {
        element.addEventListener("click", () => this.chordTrainingController?.next());
      }

      if (action === "reset") {
        element.addEventListener("click", () => this.chordTrainingController?.reset());
      }

      if (action === "end") {
        element.addEventListener("click", () => this.chordTrainingController?.end());
      }
    });
  }

  private bindChordChangeTrainingEvents(): void {
    if (!this.chordChangeTrainingController) {
      return;
    }

    this.root.querySelectorAll<HTMLElement>("[data-chord-change-action]").forEach((element) => {
      const action = element.dataset.chordChangeAction;

      if (action === "select-sequence") {
        element.addEventListener("input", () => {
          const value = element instanceof HTMLSelectElement ? element.value : "";
          if (value) {
            this.chordChangeTrainingController?.selectSequence(value);
          }
        });
      }

      if (action === "start") {
        element.addEventListener("click", () => {
          this.scaleTrainingController?.end();
          this.chordTrainingController?.end();
          this.chordChangeTrainingController?.startTraining();
        });
      }

      if (action === "repeat") {
        element.addEventListener("click", () => {
          this.scaleTrainingController?.end();
          this.chordTrainingController?.end();
          this.chordChangeTrainingController?.repeat();
        });
      }

      if (action === "reset") {
        element.addEventListener("click", () => this.chordChangeTrainingController?.reset());
      }

      if (action === "end") {
        element.addEventListener("click", () => this.chordChangeTrainingController?.end());
      }
    });
  }

  private bindScaleTrainingEvents(): void {
    if (!this.scaleTrainingController) {
      return;
    }

    this.root.querySelectorAll<HTMLSelectElement>("[data-scale-training-field]").forEach((element) => {
      element.addEventListener("input", () => {
        const field = element.dataset.scaleTrainingField;
        const rawValue = element.value;

        if (field === "scaleId") {
          this.scaleTrainingController?.updateConfig({ scaleId: rawValue });
        }

        if (field === "direction") {
          this.scaleTrainingController?.updateConfig({ direction: rawValue as ScaleDirection });
        }

        if (field === "startOctave") {
          this.scaleTrainingController?.updateConfig({ startOctave: Number(rawValue) });
        }

        if (field === "octaves") {
          this.scaleTrainingController?.updateConfig({ octaves: Number(rawValue) });
        }
      });
    });

    this.root.querySelectorAll<HTMLElement>("[data-scale-training-action]").forEach((element) => {
      const action = element.dataset.scaleTrainingAction;

      if (action === "start") {
        element.addEventListener("click", () => {
          this.chordTrainingController?.end();
          this.chordChangeTrainingController?.end();
          this.scaleTrainingController?.startTraining();
        });
      }

      if (action === "repeat") {
        element.addEventListener("click", () => {
          this.chordTrainingController?.end();
          this.chordChangeTrainingController?.end();
          this.scaleTrainingController?.repeat();
        });
      }

      if (action === "reset") {
        element.addEventListener("click", () => this.scaleTrainingController?.reset());
      }

      if (action === "end") {
        element.addEventListener("click", () => this.scaleTrainingController?.end());
      }

      if (action === "submit-manual") {
        element.addEventListener("click", () => {
          const input = this.root.querySelector<HTMLInputElement>("[data-scale-training-manual-note]");
          this.scaleTrainingController?.submitManualNote(input?.value ?? "");
        });
      }
    });
  }

  private dispatchInputs(inputs: PlaygroundInputs): void {
    const previous = this.workspace.getSnapshot().intent;

    if (inputs.notesText !== previous.notesText) {
      this.workspace.setNotes(inputs.notesText);
      return;
    }

    if (inputs.educationLevel !== previous.educationLevel) {
      this.workspace.setEducationLevel(inputs.educationLevel);
      return;
    }

    if (
      inputs.keyTonicLetter !== previous.keyTonicLetter ||
      inputs.keyAccidental !== previous.keyAccidental ||
      inputs.keyMode !== previous.keyMode
    ) {
      this.workspace.setKey({
        keyTonicLetter: inputs.keyTonicLetter,
        keyAccidental: inputs.keyAccidental,
        keyMode: inputs.keyMode,
      });
      return;
    }

    if (
      inputs.scaleRootLetter !== previous.scaleRootLetter ||
      inputs.scaleAccidental !== previous.scaleAccidental ||
      inputs.scaleType !== previous.scaleType
    ) {
      this.workspace.setScale({
        scaleRootLetter: inputs.scaleRootLetter,
        scaleAccidental: inputs.scaleAccidental,
        scaleType: inputs.scaleType,
      });
      return;
    }

    this.workspace.setChord({
      chordRootLetter: inputs.chordRootLetter,
      chordAccidental: inputs.chordAccidental,
      chordQuality: inputs.chordQuality,
      chordExtension: inputs.chordExtension,
      chordAlteration: inputs.chordAlteration,
      chordBassMode: inputs.chordBassMode,
      chordBassLetter: inputs.chordBassLetter,
      chordBassAccidental: inputs.chordBassAccidental,
    });
  }
}

function renderChordSummary(chord: { toSymbol(): string; notes: readonly { toString(): string }[] }): string {
  return `
    <div class="summary">
      <div class="result-title">${escapeHtml(chord.toSymbol())}</div>
      ${tagList(chord.notes.map((note) => note.toString()))}
    </div>
  `;
}

function renderScaleSummary(scale: { toString(): string; notes: readonly { toString(): string }[] }): string {
  return `
    <div class="summary">
      <div class="result-title">${escapeHtml(scale.toString())}</div>
      ${tagList(scale.notes.map((note) => note.toString()))}
    </div>
  `;
}

function renderKeySummary(key: {
  readonly mode: string;
  readonly keySignature: { readonly accidentals: readonly { toString(): string }[] };
  readonly degrees: readonly { readonly roman: string; readonly note: { toString(): string } }[];
  relativeMinor(): { readonly name: string };
  relativeMajor(): { readonly name: string };
  parallelMinor(): { readonly name: string };
  parallelMajor(): { readonly name: string };
  diatonicSeventhChords(): readonly { toSymbol(): string }[];
}): string {
  return `
    <div class="summary">
      ${keyValue("Armadura", key.keySignature.accidentals.map((note) => note.toString()).join(" ") || "0 acidentes")}
      ${keyValue("Relativa", key.mode === "major" ? key.relativeMinor().name : key.relativeMajor().name)}
      ${keyValue("Paralela", key.mode === "major" ? key.parallelMinor().name : key.parallelMajor().name)}
      <h3>Acordes diatonicos</h3>
      ${tagList(key.diatonicSeventhChords().map((chord) => chord.toSymbol()))}
      <h3>Graus</h3>
      ${tagList(key.degrees.map((degree) => `${degree.roman} ${degree.note.toString()}`))}
    </div>
  `;
}

function selectField(
  label: string,
  field: keyof PlaygroundInputs,
  options: readonly string[] | readonly { readonly value: string; readonly label: string }[],
  value: string,
): string {
  const normalized = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );

  return `
    <label class="field">
      <span>${escapeHtml(label)}</span>
      <select data-field="${field}">
        ${normalized
          .map(
            (option) => `
              <option value="${escapeHtml(option.value)}" ${option.value === value ? "selected" : ""}>
                ${escapeHtml(option.label)}
              </option>
            `,
          )
          .join("")}
      </select>
    </label>
  `;
}

function selectRawField(
  label: string,
  field: string,
  options: readonly string[] | readonly { readonly value: string; readonly label: string }[],
  value: string,
): string {
  const normalized = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );

  return `
    <label class="field">
      <span>${escapeHtml(label)}</span>
      <select data-scale-training-field="${escapeHtml(field)}">
        ${normalized
          .map(
            (option) => `
              <option value="${escapeHtml(option.value)}" ${option.value === value ? "selected" : ""}>
                ${escapeHtml(option.label)}
              </option>
            `,
          )
          .join("")}
      </select>
    </label>
  `;
}

function scaleDirectionOptions(): readonly { readonly value: ScaleDirection; readonly label: string }[] {
  return [
    { value: "ascending", label: "Ascendente" },
    { value: "descending", label: "Descendente" },
    { value: "ascending-descending", label: "Ascendente e descendente" },
  ];
}

function waveformOptions(): readonly { readonly value: OscillatorWaveform; readonly label: string }[] {
  return [
    { value: "sine", label: "Seno" },
    { value: "triangle", label: "Triangulo" },
    { value: "square", label: "Quadrada" },
    { value: "sawtooth", label: "Serra" },
  ];
}

function formatInversion(value: string): string {
  return {
    root: "Root Position",
    first: "Primeira inversao",
    second: "Segunda inversao",
    third: "Terceira inversao",
    fourth: "Quarta inversao",
    fifth: "Quinta inversao",
    unknown: "Desconhecida",
  }[value] ?? value;
}

function formatQuality(value: string): string {
  return {
    major: "Major",
    minor: "Minor",
    diminished: "Diminished",
    augmented: "Augmented",
    sus2: "Suspended 2",
    sus4: "Suspended 4",
    major7: "Major Seventh",
    dominant7: "Dominant Seventh",
    minor7: "Minor Seventh",
    halfDiminished: "Half-diminished",
    diminished7: "Diminished Seventh",
    add9: "Add Nine",
    sixth: "Sixth",
    minorSixth: "Minor Sixth",
    dominant9: "Dominant Ninth",
    dominant11: "Dominant Eleventh",
    dominant13: "Dominant Thirteenth",
  }[value] ?? value;
}

function formatHarmonicFunction(value: string): string {
  return {
    tonic: "Tônica",
    dominant: "Dominante",
    subdominant: "Subdominante",
    predominant: "Predominante",
    mediant: "Mediante",
    submediant: "Submediante",
    leadingTone: "Sensível",
    chromatic: "Cromática",
    unknown: "Desconhecida",
  }[value] ?? value;
}

function formatConfidence(value: string): string {
  return {
    high: "Alta",
    medium: "Média",
    low: "Baixa",
  }[value] ?? value;
}

function formatMidiStatus(value: MidiPanelState["status"]): string {
  return {
    idle: "Aguardando",
    "requesting-permission": "Solicitando permissao",
    ready: "Pronto",
    connected: "Conectado",
    "no-devices": "Nenhum dispositivo",
    "permission-denied": "Permissao negada",
    unsupported: "Navegador incompativel",
    error: "Erro",
  }[value];
}

function formatAudioContextState(value: string): string {
  return {
    running: "Pronto",
    suspended: "Suspenso",
    closed: "Encerrado",
    uninitialized: "Nao iniciado",
  }[value] ?? value;
}

function renderTrainingNotice(training: ChordTrainingState): string {
  if (training.status === "correct") {
    return `<div class="notice success">Correto!</div>`;
  }

  if (training.status === "incorrect") {
    const hasExtra = (training.lastAttempt?.extraPitchClasses.length ?? 0) > 0;
    const className = hasExtra ? "danger" : "warning";

    return `<div class="notice ${className}">Ainda nao.</div>`;
  }

  return `<div class="notice neutral">Aguardando sua resposta.</div>`;
}

function renderScaleNotice(training: ScaleTrainingState): string {
  const lastAttempt = training.attempts[training.attempts.length - 1];

  if (lastAttempt?.correct) {
    return `<div class="notice success">Nota correta.</div>`;
  }

  if (lastAttempt && !lastAttempt.correct) {
    return `<div class="notice danger">Esperada: ${escapeHtml(lastAttempt.expectedNote.toString())} · Tocada: ${escapeHtml(lastAttempt.playedNote.toString())}</div>`;
  }

  return `<div class="notice neutral">Aguardando a primeira nota correta.</div>`;
}

function renderScaleSequence(training: ScaleTrainingState): string {
  if (!training.target) {
    return emptyState("Nenhuma escala ativa.");
  }

  const items = training.target.expectedNotes
    .map((note, index) => {
      const className = getScaleStepClass(training, index);
      const marker = getScaleStepMarker(training, index);

      return `
        <div class="scale-step ${className}">
          <strong>${escapeHtml(note.toString())}</strong>
          <span>${escapeHtml(marker)}</span>
        </div>
      `;
    })
    .join("");

  return `<div class="scale-sequence">${items}</div>`;
}

function getScaleStepClass(training: ScaleTrainingState, index: number): string {
  const lastAttempt = training.attempts[training.attempts.length - 1];

  if (index < training.currentIndex) {
    return "done";
  }

  if (index === training.currentIndex && lastAttempt && !lastAttempt.correct) {
    return "wrong";
  }

  if (index === training.currentIndex) {
    return "current";
  }

  return "pending";
}

function getScaleStepMarker(training: ScaleTrainingState, index: number): string {
  const lastAttempt = training.attempts[training.attempts.length - 1];

  if (index < training.currentIndex) {
    return "OK";
  }

  if (index === training.currentIndex && lastAttempt && !lastAttempt.correct) {
    return "ERRO";
  }

  if (index === training.currentIndex) {
    return "AGORA";
  }

  return ".";
}

function formatLastScaleAttempt(attempts: readonly ScaleNoteAttempt[]): string {
  const attempt = attempts[attempts.length - 1];

  if (!attempt) {
    return "-";
  }

  return `${attempt.playedNote.toString()} - ${attempt.correct ? "correta" : "incorreta"}`;
}

function formatScaleElapsed(training: ScaleTrainingState): string {
  const firstCorrect = training.attempts.find((attempt) => attempt.correct);
  const lastAttempt = training.attempts[training.attempts.length - 1];

  if (!firstCorrect || !lastAttempt) {
    return "-";
  }

  return formatResponseTime(lastAttempt.timestamp - firstCorrect.timestamp);
}

function formatScaleDirection(direction: ScaleDirection): string {
  return {
    ascending: "Ascendente",
    descending: "Descendente",
    "ascending-descending": "Ascendente e descendente",
  }[direction];
}

function renderChordChangeNotice(training: ChordChangeTrainingState): string {
  const attempt = training.currentAttempt;

  if (attempt?.isCorrect) {
    return `<div class="notice success">Correto. Proximo acorde.</div>`;
  }

  if (attempt && attempt.extraPitchClasses.length > 0) {
    return `<div class="notice danger">Conjunto estabilizado incorreto.</div>`;
  }

  if (attempt && attempt.missingPitchClasses.length > 0) {
    return `<div class="notice warning">Acorde ainda incompleto.</div>`;
  }

  return `<div class="notice neutral">Aguardando sua resposta.</div>`;
}

function renderChordChangeTargetStrip(training: ChordChangeTrainingState): string {
  return `
    <div class="chord-change-targets">
      <div class="target-slot">
        <span>Anterior</span>
        <strong>${escapeHtml(training.previousTarget?.label ?? "-")}</strong>
      </div>
      <div class="target-slot current">
        <span>Toque agora</span>
        <strong>${escapeHtml(training.currentTarget?.label ?? "-")}</strong>
      </div>
      <div class="target-slot">
        <span>Proximo</span>
        <strong>${escapeHtml(training.nextTarget?.label ?? "Fim da sequencia")}</strong>
      </div>
    </div>
  `;
}

function renderChordChangeSequenceFlow(training: ChordChangeTrainingState): string {
  if (training.sequence.length === 0) {
    return emptyState("Nenhuma sequencia selecionada.");
  }

  const items = training.sequence
    .map((target, index) => {
      const marker = getSequenceMarker(training, index);
      const className = getSequenceClass(training, index);

      return `
        <div class="sequence-step ${className}">
          <strong>${escapeHtml(target.label)}</strong>
          <span>${escapeHtml(marker)}</span>
        </div>
      `;
    })
    .join(`<span class="sequence-arrow">-></span>`);

  return `<div class="sequence-flow">${items}</div>`;
}

function getSequenceMarker(training: ChordChangeTrainingState, index: number): string {
  if (training.status === "completed" || index < training.currentIndex) {
    return "OK";
  }

  if (index === training.currentIndex) {
    return "AGORA";
  }

  if (index === training.currentIndex + 1) {
    return "PROXIMO";
  }

  return ".";
}

function getSequenceClass(training: ChordChangeTrainingState, index: number): string {
  if (training.status === "completed" || index < training.currentIndex) {
    return "done";
  }

  if (index === training.currentIndex) {
    return "current";
  }

  if (index === training.currentIndex + 1) {
    return "next";
  }

  return "pending";
}

function renderTransitionList(training: ChordChangeTrainingState): string {
  const items = training.transitions
    .map(
      (transition) => `
        <article class="list-item split">
          <strong>${escapeHtml(transition.from.label)} -> ${escapeHtml(transition.to.label)}</strong>
          <span>${formatResponseTime(transition.durationMs)}</span>
        </article>
      `,
    )
    .join("");

  return items || emptyState("Nenhuma troca registrada.");
}

function renderTransitionSummary(transition: ChordTransitionResult | null): string {
  if (!transition) {
    return emptyState("Nenhuma troca registrada.");
  }

  return tagList([`${transition.from.label} -> ${transition.to.label} - ${formatResponseTime(transition.durationMs)}`]);
}

function formatCurrentTransitionTime(training: ChordChangeTrainingState): string {
  const attemptTime = training.currentAttempt?.responseTimeMs ?? null;

  return formatResponseTime(attemptTime);
}

function formatResponseTime(value: number | null): string {
  return value === null ? "-" : `${(value / 1000).toFixed(2)} s`;
}

function formatMilliseconds(value: number | null): string {
  return value === null ? "-" : `${Math.round(value)} ms`;
}

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatPitchClass(value: number): string {
  return ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][value] ?? String(value);
}
