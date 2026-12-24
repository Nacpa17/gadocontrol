'use strict';
// ══════════════════════════════════════════════════════════════════════════════
// ── SÓ LEITURA NO FIM DO PRAZO (6.5) ─────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════
// Este arquivo vem depois de todos os outros que gravam: ele põe o porteiro na frente das funções deles.
// Tudo o que cadastra, altera ou apaga dados da fazenda passa por aqui antes de abrir. Ver, imprimir, exportar, backup,
// restaurar, tema, senha e modo de uso ficam livres. Função nova que chama saveState()? Ponha nesta lista ou em
// LIVRES_SEM_LICENCA: o teste t_prazo_650.js reclama se ela não estiver em nenhuma.
const SO_COM_LICENCA = [
  'toggleVaccine','toggleAllVaccine','showBovineSettings','handlePhotoUpload','deleteAnimal','impDesfazer','handleOtherPhoto','deleteOther',
  'deleteApp','showVaccineAppForm','showVaccineForm','delVaccine','delWeight','reabrirConta','apagarExemplos','delRepro','deleteDeath','showDeathForm','delFin','showFinanceForm','delPasture','showMoveAnimals',
  'showWeightForm','qwSalvar','qwDesfazer','handleAssetPhoto','deleteAsset','showAssetForm','doMaintNow','delMaint','showMaintForm','delRain','showRainForm',
  'delMilk','showMilkForm','delPrice','showPriceForm','fetchArrobaNow','toggleNote','delNote','showNoteForm','togglePaid','delWorker','delWorkLog',
  'showWorkerForm','showWorkLogForm','delPayable','payNow','showPayableForm','showFarmProfileForm','delBudget','showBudgetForm','delGTA','showGTAForm',
  'scaleRemoveRow','applyPhoneePhotos','setFarmingMode','showPropertyForm','delProperty','rerunSetupWizard','wizFinish',
  // 6.7: estoque, trato, tarefas, escala, lotes, hora de vender, abates, tratamentos e brinco oficial
  'showStockItem','delStockItem','showStockMove','showStockCount','delStockMove','showFeedPlan','delFeedPlan','showFeedDone','delFeedLog',
  'addSuggestedTasks','showTaskForm','doTask','undoTask','delTask','taskForAnimal','toggleDayOff','showVacation','removeVacation','showScheduleRules','autoSchedule',
  'showLotForm','showLotAnimals','showLotMove','closeLot','reopenLot','delLot','showSellSettings','showSlaughterForm','delSlaughter',
  'showTreatmentForm','delTreatment','saveOfficialTag',
  'startCount','toggleCount','enterCount','markAllCount','cancelCount','finishCount','foundInCount','delCount','foundAnimal','showMissingForm',
  // 6.8: temperamento e ocorrências
  'showIncidentForm','delIncident','showTemperForm','setTemper','taskForFence',
  // 6.8: touro, inseminação, toque e compra de gado
  'showTurnoutForm','endTurnout','delTurnout','showBullExam','delBullExam','showIatfForm','doneIatfStep','showIatfInsem','closeIatf','reopenIatf','delIatf','showPregCheck','delPregCheck','showBuyCattle','undoPurchase',
  // 6.9: contatos, aluguel de pasto, leite, nota fiscal e mapa
  'showContactForm','delContact','showBoardingForm','showBoardingMove','showBoardingBill','delBoardingMove','undoBoardingBill','closeBoarding','delBoarding',
  'showDryOff','undoDryOff','showMilkBulk','showReadInvoice','abrirNota','conferirNota','undoInvoice','mapDraw','mapErase','mapFinish','blankMap','showMapPhoto','mapPhotoFile','mapNoPhoto','showGoals',
  // Modo Campo: a pergunta e o botão que grava no fim
  'flowPesar','flowPesarConfirm','flowConfirmVacina','flowVacinaSave','flowParto','flowPartoSave','flowMover','flowMoverConfirm','flowFoto','flowFotoTake',
  'flowObito','flowObitoConfirm','flowOrdenha','flowOrdenhaConfirm','flowChuva','flowChuvaConfirm','flowAnotacao','flowAnotacaoConfirm','flowNovoConfirm',
];
const LIVRES_SEM_LICENCA = ['loadState','wizSkip','dispensarAvisoDados','dispensarAvisoFotos','dispensarAvisoReprodutor','reduzirFotosGrandes','autoFetchArroba',
  'setWebcam','restoreBackup','importData','wizOpenCopy','resetToSeed','setTheme','toggleTheme','setMovimento','setFontScale','markSetupSeen','setOfficePassword','checkOfficePassword','enterMode','switchMode','showMenuScreens','sendMarket','showWeatherCity','hideWeather','copiarCartaz','guardarCartaz','textoDoCartaz','cartazNoCelular','showMonthSummary','skipMarket','closeNews'];
// Botão que grava no fim das perguntas: dois toques seguidos gravam uma vez só.
['flowPesarConfirm','flowNovoConfirm','flowMoverConfirm','flowVacinaSave','flowPartoSave','flowObitoConfirm','flowOrdenhaConfirm','flowChuvaConfirm','flowAnotacaoConfirm','doMaintNow','togglePaid','scaleRemoveRow','addSuggestedTasks','doTask','undoTask','taskForAnimal','toggleDayOff','removeVacation','autoSchedule','reopenLot','startCount','finishCount','foundInCount','foundAnimal','setTemper','taskForFence','doneIatfStep','reopenIatf','sendMarket','mapFinish','blankMap','mapPhotoFile','copiarCartaz','guardarCartaz','cartazNoCelular'].forEach(n=>{
  const f=window[n]; let rodando=false;
  window[n]=async function(...a){ if(rodando) return; rodando=true; try{ return await f.apply(this,a); } finally { rodando=false; } };
});
SO_COM_LICENCA.forEach(n=>{
  const f=window[n];
  if(typeof f!=='function') return console.error('Fim do prazo: não achei a função '+n);
  window[n]=function(...a){
    if(guardWrite()) return f.apply(this,a);
    const alvo=window.event&&window.event.target;   // caixinha marcada volta ao que era
    if(alvo&&alvo.type==='checkbox') alvo.checked=!alvo.checked;
  };
});
// Animal novo pelo Modo Campo também respeita o limite do plano.
{ const f=window.flowNovoAnimal; window.flowNovoAnimal=function(...a){ if(guardNewAnimal()) return f.apply(this,a); }; }
