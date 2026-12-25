import { NotFoundException, ParseUUIDPipe } from '@nestjs/common';

/** Mã trong đường dẫn sai dạng thì coi như không có, thay vì trả câu lỗi kỹ thuật tiếng Anh cho khách. */
export class IdPipe extends ParseUUIDPipe {
  constructor() { super({ exceptionFactory: () => new NotFoundException('Không tìm thấy. Có thể đường dẫn bị thiếu hoặc gõ nhầm.') }); }
}
