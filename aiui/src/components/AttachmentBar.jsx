// Toolbar above the message box: camera/photo button, Watch Party controls, and Sign out.

import {useContext, useRef} from "react";
import { AccountControlsContext } from "../utils/accountControlsContext";

const AttachmentBar = ({
  onImagePick,
  pendingImage,
  watchModeEnabled,
  watchSession,
  isRestoringWatchSession,
  isThinking,
  isSendingBeat,
  watchPartyError,
  watchPartyNotice,
  onStartWatchParty,
  onSendBeat,
  onTurnOffWatchParty,
}) =>{
     const fileInputRef = useRef(null);
     const accountControls = useContext(AccountControlsContext);
     return(
    <div className="attachmentBar">
        {pendingImage && (
             <img src={pendingImage} alt="preview" className="imgPreview"/>
        )}

        <input type="file" accept="image/*" ref={fileInputRef} style ={{display:"none"}}
        onChange={(e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
         reader.onload = () => onImagePick(reader.result);
        reader.readAsDataURL(file);
        e.target.value = "";
    }}/>
        <button className="imgBtn" onClick={() => fileInputRef.current.click()}>
            <img src="/camera.svg" alt="attach photo" />
        </button>
        {!watchModeEnabled || !watchSession ? (
            <button type="button" className="watch-party-start" onClick={onStartWatchParty} disabled={isThinking || isSendingBeat}>
                Start Watch Party
            </button>
        ) : (
            <>
                <span className="watch-party-status" title={`Watching ${watchSession.productionTitle}`}>
                    {watchSession.currentBeat
                        ? `Scene ${watchSession.currentBeat.sceneNumber} · Beat ${watchSession.currentBeat.beatNumber}`
                        : isRestoringWatchSession ? "Restoring…" : "Beat 1 next"}
                </span>
                <button
                    type="button"
                    className="watch-party-control"
                    onClick={() => onSendBeat("previous")}
                    disabled={isThinking || isSendingBeat || isRestoringWatchSession}
                    aria-label="Previous beat"
                    title="Send previous beat"
                >
                    ←
                </button>
                <button
                    type="button"
                    className="watch-party-control watch-party-next"
                    onClick={() => onSendBeat("next")}
                    disabled={isThinking || isSendingBeat || isRestoringWatchSession}
                    aria-label={isSendingBeat ? "Sending next beat" : "Next beat"}
                    title={isSendingBeat ? "Sending next beat" : "Send next beat"}
                >
                    {isSendingBeat ? "…" : "→"}
                </button>
                <button
                    type="button"
                    className="watch-party-control watch-party-stop"
                    onClick={onTurnOffWatchParty}
                    disabled={isThinking || isSendingBeat}
                    aria-label="Turn off Watch Party"
                    title="Turn off Watch Party"
                >
                    ×
                </button>
            </>
        )}
        {watchPartyError && <span className="watch-party-inline-message" role="alert">{watchPartyError}</span>}
        {watchPartyNotice && <span className="watch-party-inline-message" role="status">{watchPartyNotice}</span>}
        {accountControls?.error && (
            <span className="watch-party-inline-message" role="alert">{accountControls.error}</span>
        )}
        {accountControls && (
            <button
                type="button"
                className="watch-party-start"
                style={{ marginInlineStart: "auto", whiteSpace: "nowrap" }}
                onClick={accountControls.signOut}
                disabled={accountControls.busy}
            >
                Sign out
            </button>
        )}
    </div>
    );
};

export default AttachmentBar;
