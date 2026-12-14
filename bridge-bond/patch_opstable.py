import sys

with open('src/pages/Op.tsx', 'r', encoding='utf-8') as f:
    c = f.read()

target = """                    ops.filter((op: any) => !allCompOps.includes(op.op_num)).map((op: any) => (
                      <OpTableRow
                        key={op.op_num}
                        op={op}
                        opPalletReads={dbPalletReads}
                        manualApontados={manualApontados}
                        manualDataProducao={manualDataProducao}
                        manualMedidores={manualMedidores}
                        unlockedOPs={unlockedOPs}
                        meterSettings={meterSettings}
                        setAuthAction={setAuthAction}
                        setShowAuthDialog={setShowAuthDialog}
                        setAuthPass={setAuthPass}
                        setAuthError={setAuthError}
                        setManualDataProducao={setManualDataProducao}
                        setManualApontados={setManualApontados}
                        setManualMedidores={setManualMedidores}
                        openParetoModal={openParetoModal}
                        setSelectedOp={setSelectedOp}
                        setAuthUser={setAuthUser}
                      />
                    ))"""

replacement = """                    ops.filter((op: any) => !allCompOps.some((c: any) => c.comp_op === op.op_num)).map((op: any) => {
                      const children = allCompOps
                        .filter((c: any) => c.main_op === op.op_num)
                        .map((c: any) => ops.find((o: any) => o.op_num === c.comp_op))
                        .filter(Boolean);
                        
                      const commonProps = {
                        opPalletReads: dbPalletReads,
                        manualApontados,
                        manualDataProducao,
                        manualMedidores,
                        unlockedOPs,
                        meterSettings,
                        setAuthAction,
                        setShowAuthDialog,
                        setAuthPass,
                        setAuthError,
                        setManualDataProducao,
                        setManualApontados,
                        setManualMedidores,
                        openParetoModal,
                        setSelectedOp,
                        setAuthUser
                      };

                      return (
                        <React.Fragment key={op.op_num}>
                          <OpTableRow
                            key={op.op_num}
                            op={op}
                            {...commonProps}
                          />
                          {children.map((childOp: any) => (
                            <OpTableRow
                              key={childOp.op_num}
                              op={childOp}
                              isChild={true}
                              {...commonProps}
                            />
                          ))}
                        </React.Fragment>
                      );
                    })"""

if target in c:
    c = c.replace(target, replacement)
    with open('src/pages/Op.tsx', 'w', encoding='utf-8') as f:
        f.write(c)
    print("Replaced OpsTable rendering")
else:
    print("Could not find target")
