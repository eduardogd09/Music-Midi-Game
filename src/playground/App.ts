import { Renderer } from "./Renderer";
import { MusicWorkspace } from "../workspace/MusicWorkspace";
import { DEFAULT_INPUTS } from "./State";
import { MidiPanelController } from "./midi/MidiPanelController";
import { ChordTrainingController } from "../training/ChordTrainingController";
import { ChordChangeTrainingController } from "../training/chord-changes/ChordChangeTrainingController";
import { ScaleTrainingController } from "../training/scales/ScaleTrainingController";
import { AudioController } from "../audio/AudioController";

export class App {
  constructor(
    private readonly root: HTMLElement,
    private readonly workspace = new MusicWorkspace(DEFAULT_INPUTS),
    private readonly midiPanelController?: MidiPanelController,
    private readonly chordTrainingController?: ChordTrainingController,
    private readonly chordChangeTrainingController?: ChordChangeTrainingController,
    private readonly scaleTrainingController?: ScaleTrainingController,
    private readonly audioController?: AudioController,
  ) {}

  start(): void {
    this.chordTrainingController?.connect();
    this.chordChangeTrainingController?.connect();
    this.scaleTrainingController?.connect();
    this.audioController?.start();
    new Renderer(
      this.root,
      this.workspace,
      this.midiPanelController,
      this.chordTrainingController,
      this.chordChangeTrainingController,
      this.scaleTrainingController,
      this.audioController,
    ).mount();
  }
}
