/*
	This file is part of the OdinMS Maple Story Server
    Copyright (C) 2008 Patrick Huy <patrick.huy@frz.cc>
		       Matthias Butz <matze@odinms.de>
		       Jan Christian Meyer <vimes@odinms.de>

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU Affero General Public License as
    published by the Free Software Foundation version 3 as published by
    the Free Software Foundation. You may not use, modify or distribute
    this program under any other version of the GNU Affero General Public
    License.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU Affero General Public License for more details.

    You should have received a copy of the GNU Affero General Public License
    along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/
package net.server.channel.handlers;

import client.Client;
import client.processor.stat.AssignSPProcessor;
import net.AbstractPacketHandler;
import net.packet.InPacket;

public final class DistributeSPHandler extends AbstractPacketHandler {
    @Override
    public final void handlePacket(InPacket p, Client c) {
        p.readInt();
        int skillid = p.readInt();

        // Classic's skill window can add several points at once: a count after the skill id (without one, a single point)
        int count = p.available() >= 4 ? Math.max(1, Math.min(p.readInt(), 200)) : 1;
        for (int i = 0; i < count; i++) {
            if (!AssignSPProcessor.SPAssignAction(c, skillid)) {
                break;
            }
        }
    }
}