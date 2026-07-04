import "./styles.css";
import { App } from "./playground/App";
import { MidiManager } from "./midi/MidiManager";
import { MidiWorkspaceController } from "./midi/MidiWorkspaceController";
import { MusicWorkspace } from "./workspace/MusicWorkspace";
import { DEFAULT_INPUTS } from "./playground/State";
import { MidiPanelController } from "./playground/midi/MidiPanelController";
import { ChordTrainingController } from "./training/ChordTrainingController";
import { ChordChangeTrainingController } from "./training/chord-changes/ChordChangeTrainingController";
import { ScaleTrainingController } from "./training/scales/ScaleTrainingController";
import { AudioController } from "./audio/AudioController";

const app = document.querySelector<HTMLDivElement>("#app");
const workspace = new MusicWorkspace(DEFAULT_INPUTS);
const midiManager = new MidiManager();
const midiWorkspaceController = new MidiWorkspaceController(midiManager, workspace);
const audioController = new AudioController(midiManager);
const midiPanelController = new MidiPanelController(midiManager, midiWorkspaceController, audioController);
const chordTrainingController = new ChordTrainingController(workspace);
const chordChangeTrainingController = new ChordChangeTrainingController(workspace);
const scaleTrainingController = new ScaleTrainingController(midiWorkspaceController, undefined, {
  onStartTraining: () => {
    chordTrainingController.end();
    chordChangeTrainingController.end();
  },
});

if (app) {
  new App(
    app,
    workspace,
    midiPanelController,
    chordTrainingController,
    chordChangeTrainingController,
    scaleTrainingController,
    audioController,
  ).start();
}
