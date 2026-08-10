import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should provide dashboard metrics and three credit cards', () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const dashboard = fixture.componentInstance;
    expect(dashboard.metrics).toHaveLength(3);
    expect(dashboard.cards).toHaveLength(3);
    expect(dashboard.cards[0].name).toBe('HDFC Infinia');
  });
});
