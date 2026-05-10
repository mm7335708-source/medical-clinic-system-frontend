using AutoMapper;
using MedicalClinicSystem.Application.DTOs.Audit;
using MedicalClinicSystem.Application.DTOs.Common;
using MedicalClinicSystem.Application.Interfaces.Persistence;
using MedicalClinicSystem.Application.Services.Interfaces;
using MedicalClinicSystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace MedicalClinicSystem.Application.Services.Implementations
{
    public class AuditLogService : IAuditLogService
    {
        private readonly IApplicationDbContext _context;
        private readonly IMapper _mapper;
        private readonly ICurrentUserContext _currentUser;

        public AuditLogService(IApplicationDbContext context, IMapper mapper, ICurrentUserContext currentUser)
        {
            _context = context;
            _mapper = mapper;
            _currentUser = currentUser;
        }

        public async Task RecordAsync(CreateAuditLogRequestDto request, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(request.Action) || string.IsNullOrWhiteSpace(request.EntityName))
            {
                return;
            }

            var entity = new AuditLog
            {
                Action = request.Action.Trim(),
                EntityName = request.EntityName.Trim(),
                EntityId = request.EntityId,
                Details = request.Details,
                UserId = request.UserId ?? _currentUser.UserId,
                ClinicId = request.ClinicId ?? _currentUser.ClinicId
            };

            await _context.AuditLogs.AddAsync(entity, cancellationToken);
            await _context.SaveChangesAsync(cancellationToken);
        }

        public async Task<PagedResultDto<AuditLogResponseDto>> GetPagedAsync(AuditLogFilterRequestDto request, CancellationToken cancellationToken = default)
        {
            var pageNumber = request.PageNumber < 1 ? 1 : request.PageNumber;
            var pageSize = request.PageSize < 1 ? 20 : request.PageSize;

            var query = _context.AuditLogs.AsQueryable();

            if (!_currentUser.IsAdmin && _currentUser.ClinicId.HasValue)
            {
                query = query.Where(x => x.ClinicId == _currentUser.ClinicId.Value);
            }

            if (!string.IsNullOrWhiteSpace(request.Action))
            {
                var action = request.Action.Trim().ToLower();
                query = query.Where(x => x.Action.ToLower().Contains(action));
            }

            if (!string.IsNullOrWhiteSpace(request.EntityName))
            {
                var entityName = request.EntityName.Trim().ToLower();
                query = query.Where(x => x.EntityName.ToLower().Contains(entityName));
            }

            if (request.UserId.HasValue)
            {
                query = query.Where(x => x.UserId == request.UserId.Value);
            }

            if (request.ClinicId.HasValue)
            {
                query = query.Where(x => x.ClinicId == request.ClinicId.Value);
            }

            if (request.FromDate.HasValue)
            {
                query = query.Where(x => x.CreatedAt >= request.FromDate.Value);
            }

            if (request.ToDate.HasValue)
            {
                var toExclusive = request.ToDate.Value.Date.AddDays(1);
                query = query.Where(x => x.CreatedAt < toExclusive);
            }

            query = query.OrderByDescending(x => x.CreatedAt);

            var totalCount = await query.CountAsync(cancellationToken);
            var items = await query
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(cancellationToken);

            return new PagedResultDto<AuditLogResponseDto>
            {
                Items = _mapper.Map<List<AuditLogResponseDto>>(items),
                TotalCount = totalCount,
                PageNumber = pageNumber,
                PageSize = pageSize,
                TotalPages = (int)Math.Ceiling(totalCount / (double)pageSize)
            };
        }
    }
}
