/** Synthesized engine and road ambience. Audio starts only after the player enters the world. */
export class DrivingAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private engineGain?: GainNode;
  private oscillator?: OscillatorNode;
  private harmonic?: OscillatorNode;
  private filter?: BiquadFilterNode;
  private active = false;

  async start() {
    if (!this.context) {
      const Context = window.AudioContext;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.context.destination);
      this.filter = this.context.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 900;
      this.filter.connect(this.master);
      this.engineGain = this.context.createGain();
      this.engineGain.gain.value = 0;
      this.engineGain.connect(this.filter);
      this.oscillator = this.context.createOscillator();
      this.oscillator.type = 'sawtooth';
      this.oscillator.frequency.value = 48;
      this.oscillator.connect(this.engineGain);
      this.oscillator.start();
      this.harmonic = this.context.createOscillator();
      this.harmonic.type = 'triangle';
      this.harmonic.frequency.value = 96;
      const harmonicGain = this.context.createGain();
      harmonicGain.gain.value = .22;
      this.harmonic.connect(harmonicGain);
      harmonicGain.connect(this.filter);
      this.harmonic.start();
    }
    await this.context.resume();
    this.active = true;
    this.master?.gain.setTargetAtTime(.12,this.context.currentTime,.18);
  }

  update(speed:number, throttle:boolean, boosting:boolean, paused:boolean) {
    if (!this.context || !this.active) return;
    const t=this.context.currentTime;
    const rpm=42+Math.min(speed,360)*.72+(throttle?18:0)+(boosting?35:0);
    this.oscillator?.frequency.setTargetAtTime(rpm,t,.08);
    this.harmonic?.frequency.setTargetAtTime(rpm*2.03,t,.08);
    this.engineGain?.gain.setTargetAtTime(paused?0:(.025+Math.min(speed/360,.65)*.13),t,.12);
    if(this.filter) this.filter.frequency.setTargetAtTime(420+speed*5+(boosting?700:0),t,.12);
    this.master?.gain.setTargetAtTime(paused?0:.12,t,.15);
  }

  stop() {
    this.active=false;
    if(this.context) this.master?.gain.setTargetAtTime(0,this.context.currentTime,.08);
  }
}
