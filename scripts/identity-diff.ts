/**
 * Prove identity packages + difficulty change real createNewSave outcomes.
 * Run: pnpm tsx --tsconfig tsconfig.app.json scripts/identity-diff.ts
 */
import { createNewSave } from '@/lib/career/create';
import {
  attrBudgetFor,
  buildF1Driver,
  buildFootPlayer,
  buildControlledManager,
  packagesForMode,
} from '@/lib/career/identity';
import { DIFFICULTY_PRESETS } from '@/config/constants';
import type { DifficultyPreset } from '@/types';

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('✗', msg);
    process.exitCode = 1;
  } else {
    console.log('✓', msg);
  }
}

async function main() {
  // 1) Attr budgets scale with difficulty
  assert(attrBudgetFor('Arcade') > attrBudgetFor('Normale'), 'Arcade has more attr points than Normale');
  assert(attrBudgetFor('Normale') > attrBudgetFor('Hardcore'), 'Normale has more attr points than Hardcore');

  // 2) Difficulty presets differ in engine knobs
  const a = DIFFICULTY_PRESETS.Arcade;
  const h = DIFFICULTY_PRESETS.Hardcore;
  assert(a.aiSkill < h.aiSkill, 'Hardcore AI skill higher than Arcade');
  assert(a.injuryFrequency < h.injuryFrequency, 'Hardcore injuries higher than Arcade');
  assert(a.youthGrowth > h.youthGrowth, 'Arcade youth growth higher than Hardcore');

  // 3) Pure F1 builders: two packages differ
  const pkgA = packagesForMode('f1_driver')[0];
  const pkgB = packagesForMode('f1_driver').find(p => p.id === 'fd_veteran')!;
  const dA = buildF1Driver({
    packageId: pkgA.id, difficulty: 'Normale', firstName: 'A', lastName: 'One',
    attrs: { exp: 6, rac: 7, awa: 6, pac: 7 },
  });
  const dB = buildF1Driver({
    packageId: pkgB.id, difficulty: 'Normale', firstName: 'B', lastName: 'Two',
    attrs: { exp: 6, rac: 7, awa: 6, pac: 7 },
  });
  assert(dA.reputation !== dB.reputation || dA.skills.technicalFeedback !== dB.skills.technicalFeedback,
    `F1 packages differ (rep ${dA.reputation} vs ${dB.reputation}, tech ${dA.skills.technicalFeedback} vs ${dB.skills.technicalFeedback})`);

  // 4) Same package, different difficulty → different overall/rep
  const soft = buildF1Driver({
    packageId: 'fd_feeder', difficulty: 'Arcade', firstName: 'Soft', lastName: 'Pack',
    attrs: { exp: 9, rac: 9, awa: 9, pac: 9 },
  });
  const hard = buildF1Driver({
    packageId: 'fd_feeder', difficulty: 'Hardcore', firstName: 'Hard', lastName: 'Pack',
    attrs: { exp: 3, rac: 3, awa: 3, pac: 3 },
  });
  const ovrSoft = (soft.skills.pureSpeed + soft.skills.race + soft.skills.qualifying) / 3;
  const ovrHard = (hard.skills.pureSpeed + hard.skills.race + hard.skills.qualifying) / 3;
  assert(ovrSoft > ovrHard, `Arcade feeder OVR ${ovrSoft.toFixed(1)} > Hardcore ${ovrHard.toFixed(1)}`);

  // 5) Football player packages differ
  const st = buildFootPlayer({ packageId: 'fp_finisher', difficulty: 'Normale', firstName: 'S', lastName: 'T', attrs: { pac: 4, sho: 8, pas: 3, dri: 4, def: 2, phy: 5 } });
  const cb = buildFootPlayer({ packageId: 'fp_destroyer', difficulty: 'Normale', firstName: 'C', lastName: 'B', attrs: { pac: 4, sho: 2, pas: 3, dri: 3, def: 8, phy: 6 } });
  assert(st.skills.shooting > cb.skills.shooting, `Finisher shooting ${st.skills.shooting} > destroyer ${cb.skills.shooting}`);
  assert(cb.skills.defending > st.skills.defending, `Destroyer defending ${cb.skills.defending} > finisher ${st.skills.defending}`);
  assert(st.position === 'ST' && cb.position === 'CB', `Positions ST/CB (${st.position}/${cb.position})`);

  // 6) Managers differ by package
  const rookie = buildControlledManager({ packageId: 'fm_academy', difficulty: 'Normale', firstName: 'R', lastName: 'Ook' });
  const legend = buildControlledManager({ packageId: 'fm_legend', difficulty: 'Normale', firstName: 'L', lastName: 'Eg' });
  assert(legend.reputation > rookie.reputation, `Legend rep ${legend.reputation} > academy ${rookie.reputation}`);
  assert((legend.experience ?? 0) > (rookie.experience ?? 0), 'Legend experience > academy');

  // 7) Full createNewSave path
  const saveSoft = await createNewSave({
    sport: 'f1', mode: 'f1_driver', name: 'ID Soft', difficulty: 'Arcade',
    driver: soft, teamId: 'team_rbr', replaceSeat: 1,
  });
  const saveHard = await createNewSave({
    sport: 'f1', mode: 'f1_driver', name: 'ID Hard', difficulty: 'Hardcore',
    driver: hard, teamId: 'team_rbr', replaceSeat: 0,
  });
  assert(saveSoft.settings.cfg.aiSkill < saveHard.settings.cfg.aiSkill, 'Save cfg AI skill Arcade < Hardcore');
  assert(saveSoft.settings.difficulty === 'Arcade' && saveHard.settings.difficulty === 'Hardcore', 'Save difficulty labels stored');
  const softAth = saveSoft.f1!.teams.flatMap(t => t.drivers).find(d => d.id === soft.id);
  const hardAth = saveHard.f1!.teams.flatMap(t => t.drivers).find(d => d.id === hard.id);
  assert(!!softAth && !!hardAth, 'Controlled drivers present in saves');
  const softO = (softAth!.skills.pureSpeed + softAth!.skills.race) / 2;
  const hardO = (hardAth!.skills.pureSpeed + hardAth!.skills.race) / 2;
  assert(softO > hardO, `Save driver skills Arcade ${softO.toFixed(1)} > Hardcore ${hardO.toFixed(1)}`);

  const saveMgrA = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Mgr A', difficulty: 'Normale',
    manager: rookie, clubId: '',
  });
  const saveMgrB = await createNewSave({
    sport: 'football', mode: 'football_manager', name: 'Mgr B', difficulty: 'Normale',
    manager: legend, clubId: '',
  });
  assert(
    (saveMgrA.controlledManager?.reputation ?? 0) < (saveMgrB.controlledManager?.reputation ?? 0),
    `Save manager rep ${saveMgrA.controlledManager?.reputation} < ${saveMgrB.controlledManager?.reputation}`,
  );

  if (process.exitCode) {
    console.error('\nidentity-diff FAILED');
    process.exit(1);
  }
  console.log('\nidentity-diff OK — packages & difficulty change real saves');
}

main().catch(e => { console.error(e); process.exit(1); });
