/*
Classic 1st Accompaniment (Kerning PQ): the stage's way on. Every stage map names this script on its next00 portal;
Cloto opens it (linkToNextStage swaps in kpq0..kpq4) once the stage is cleared, so before that it only says so.
*/

function enter(pi) {
    var eim = pi.getPlayer().getEventInstance();
    if (eim == null) {
        return false;
    }

    var stage = (pi.getMapId() - 80000000) / 100 + 1;
    if (eim.getProperty(stage + "stageclear") != null) {
        var target = eim.getMapInstance(pi.getMapId() + 100);
        pi.playPortalSound();
        pi.getPlayer().changeMap(target, target.getPortal("st00"));
        return true;
    }

    pi.getPlayer().dropMessage(5, "The portal is not opened yet.");
    return false;
}
